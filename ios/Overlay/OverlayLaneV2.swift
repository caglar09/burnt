import Foundation

// Pure main-thread state machine. No UIKit, Expo, timers or callbacks.
// Effects are applied after state transitions by the owning coordinator.
final class OverlayLaneV2 {
  enum Kind { case dialog, toast }
  struct Request {
    let id: String
    let instanceId: String
    let enqueuedAt: TimeInterval
    var duration: TimeInterval
    var sequence = 0
    var shown = false
    var deadline: TimeInterval?
  }
  enum Effect {
    case present(Request)
    case remove(Request)
    case event(Request, [String: Any])
  }
  struct Admission {
    let error: String?
    let effects: [Effect]
  }

  let kind: Kind
  private(set) var active: Request?
  private(set) var pending: [Request] = []
  private var limit: Int { kind == .dialog ? 16 : 8 }
  var isEmpty: Bool { active == nil && pending.isEmpty }
  init(_ kind: Kind) { self.kind = kind }

  private func event(_ value: inout Request, _ state: String, _ extra: [String: Any] = [:]) -> Effect {
    value.sequence += 1
    var payload: [String: Any] = ["id": value.id, "instanceId": value.instanceId, "sequence": value.sequence, "state": state]
    extra.forEach { payload[$0.key] = $0.value }
    return .event(value, payload)
  }
  private func terminal(_ request: Request, reason: String, remove: Bool, result: [String: Any]? = nil, code: String? = nil) -> [Effect] {
    var value = request
    var extra: [String: Any] = ["reason": reason]
    if let code = code { extra["code"] = code }
    else if kind == .dialog { extra["result"] = result ?? ["status": "dismissed", "reason": reason] }
    let end = event(&value, code == nil ? "hidden" : "failed", extra)
    return (remove ? [.remove(request)] : []) + [end]
  }
  private func pump() -> [Effect] {
    guard active == nil, !pending.isEmpty else { return [] }
    let next = pending.removeFirst()
    active = next
    return [.present(next)]
  }
  func admit(_ request: Request, policy: String = "enqueue") -> Admission {
    if active?.instanceId == request.instanceId || pending.contains(where: { $0.instanceId == request.instanceId }) {
      return Admission(error: "ERR_INVALID_OPTIONS", effects: [])
    }
    if kind == .dialog && !["enqueue", "replace", "reject"].contains(policy) {
      return Admission(error: "ERR_INVALID_OPTIONS", effects: [])
    }
    if kind == .dialog && (pending.contains(where: { $0.id == request.id }) || (active?.id == request.id && policy != "replace")) {
      return Admission(error: "ERR_DIALOG_ACTIVE", effects: [])
    }
    if kind == .dialog && policy == "reject" && active != nil {
      return Admission(error: "ERR_DIALOG_ACTIVE", effects: [])
    }
    if kind == .toast, let index = pending.firstIndex(where: { $0.id == request.id }) {
      let old = pending[index]
      pending[index] = request
      return Admission(error: nil, effects: terminal(old, reason: "replaced", remove: false))
    }
    if let old = active, (kind == .dialog && policy == "replace") || (kind == .toast && old.id == request.id) {
      active = request
      return Admission(error: nil, effects: terminal(old, reason: "replaced", remove: true) + [.present(request)])
    }
    if active != nil && pending.count >= limit {
      return Admission(error: "ERR_QUEUE_FULL", effects: [])
    }
    pending.append(request)
    return Admission(error: nil, effects: pump())
  }
  func markShown(_ instanceId: String, now: TimeInterval) -> [Effect] {
    guard var current = active, current.instanceId == instanceId, !current.shown else { return [] }
    current.shown = true
    if kind == .toast && current.duration > 0 { current.deadline = now + current.duration }
    let effect = event(&current, "shown")
    active = current
    return [effect]
  }
  func finish(_ instanceId: String, reason: String, result: [String: Any]? = nil, code: String? = nil) -> [Effect] {
    guard let old = active, old.instanceId == instanceId else { return [] }
    active = nil
    return terminal(old, reason: reason, remove: true, result: result, code: code) + pump()
  }
  func dismiss(id: String, instanceId: String?, reason: String = "programmatic") -> [Effect] {
    func matches(_ request: Request) -> Bool { request.id == id && (instanceId == nil || request.instanceId == instanceId) }
    if let old = active, matches(old) { return finish(old.instanceId, reason: reason) }
    if let index = pending.firstIndex(where: matches) { return terminal(pending.remove(at: index), reason: reason, remove: false) }
    return []
  }
  func drain(reason: String) -> [Effect] {
    let old = active
    let queued = pending
    active = nil; pending.removeAll()
    return (old.map { terminal($0, reason: reason, remove: true) } ?? []) + queued.flatMap { terminal($0, reason: reason, remove: false) }
  }
  func updateDuration(id: String, instanceId: String?, duration: TimeInterval?, now: TimeInterval) -> Request? {
    guard kind == .toast else { return nil }
    func matches(_ request: Request) -> Bool { request.id == id && (instanceId == nil || request.instanceId == instanceId) }
    if var current = active, matches(current) {
      if let duration = duration {
        current.duration = duration
        current.deadline = current.shown && duration > 0 ? now + duration : nil
        active = current
      }
      return current
    }
    if let index = pending.firstIndex(where: matches) {
      if let duration = duration { pending[index].duration = duration }
      return pending[index]
    }
    return nil
  }
  func tick(now: TimeInterval) -> [Effect] {
    guard kind == .toast else { return [] }
    let expired = pending.filter { $0.duration > 0 && now - $0.enqueuedAt >= 5 }
    pending.removeAll { item in expired.contains { $0.instanceId == item.instanceId } }
    var effects = expired.flatMap { terminal($0, reason: "expired", remove: false) }
    if let current = active, let deadline = current.deadline, now >= deadline {
      effects += finish(current.instanceId, reason: "timeout")
    }
    return effects
  }
  var nextDeadline: TimeInterval? {
    guard kind == .toast else { return nil }
    return ([active?.deadline].compactMap { $0 } + pending.filter { $0.duration > 0 }.map { $0.enqueuedAt + 5 }).min()
  }
}
