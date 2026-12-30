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
    var resumeOnBackground = false
    var suspendedAt: TimeInterval?
    var remaining: TimeInterval?
    var resuming = false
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
  private(set) var backgrounded = false
  // Longer than one default toast (5s + entrance), so a queued one still gets its turn.
  private static let toastQueueTtl: TimeInterval = 15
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
    guard !backgrounded, active == nil, !pending.isEmpty else { return [] }
    let next = pending.removeFirst()
    active = next
    return [.present(next)]
  }
  func admit(_ request: Request, policy: String = "enqueue") -> Admission {
    if backgrounded { return Admission(error: "ERR_HOST_UNAVAILABLE", effects: []) }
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
    guard !backgrounded, var current = active, current.instanceId == instanceId, !current.shown || current.resuming else { return [] }
    let resumed = current.resuming
    current.shown = true
    current.resuming = false
    current.suspendedAt = nil
    if kind == .toast && current.duration > 0 { current.deadline = now + (current.remaining ?? current.duration) }
    current.remaining = nil
    let effect = event(&current, resumed ? "resumed" : "shown")
    active = current
    return [effect]
  }
  func finish(_ instanceId: String, reason: String, result: [String: Any]? = nil, code: String? = nil) -> [Effect] {
    guard let old = active, old.instanceId == instanceId else { return [] }
    active = nil
    return terminal(old, reason: reason, remove: old.suspendedAt == nil, result: result, code: code) + pump()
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
    active = nil; pending.removeAll(); backgrounded = false
    return (old.map { terminal($0, reason: reason, remove: $0.suspendedAt == nil) } ?? []) + queued.flatMap { terminal($0, reason: reason, remove: false) }
  }
  func updateDuration(id: String, instanceId: String?, duration: TimeInterval?, now: TimeInterval) -> Request? {
    guard kind == .toast else { return nil }
    func matches(_ request: Request) -> Bool { request.id == id && (instanceId == nil || request.instanceId == instanceId) }
    if var current = active, matches(current) {
      if let duration = duration {
        current.duration = duration
        if current.suspendedAt != nil || current.resuming {
          current.remaining = duration > 0 ? duration : nil
          current.deadline = nil
        } else { current.deadline = current.shown && duration > 0 ? now + duration : nil }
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
  // Only already-shown requests can suspend. Queued opt-in requests can wait
  // without a suspended event; an interrupted first presentation is terminal.
  func suspend(now: TimeInterval) -> [Effect] {
    guard !backgrounded else { return [] }
    backgrounded = true
    var effects: [Effect] = []
    if var current = active {
      if current.resumeOnBackground && current.shown && (current.deadline.map { $0 > now } ?? true) {
        let alreadySuspended = current.resuming
        current.remaining = current.deadline.map { max(0, $0 - now) } ?? current.remaining
        current.deadline = nil; current.suspendedAt = now; current.resuming = false
        effects.append(.remove(current))
        if !alreadySuspended { effects.append(event(&current, "suspended", ["reason": "lifecycle"])) }
        active = current
      } else {
        active = nil
        effects += terminal(current, reason: current.deadline.map { $0 <= now } == true ? "timeout" : "lifecycle", remove: true)
      }
    }
    let dropped = pending.filter { !$0.resumeOnBackground }
    pending = pending.filter { $0.resumeOnBackground }.map { request in
      var value = request; value.suspendedAt = now; return value
    }
    effects += dropped.flatMap { terminal($0, reason: "lifecycle", remove: false) }
    return effects
  }
  func resume(now: TimeInterval) -> [Effect] {
    guard backgrounded else { return [] }
    var effects = tick(now: now)
    backgrounded = false
    pending = pending.map { var value = $0; value.suspendedAt = nil; return value }
    if var current = active, current.suspendedAt != nil {
      current.suspendedAt = nil; current.resuming = true
      active = current; effects.append(.present(current))
    } else { effects += pump() }
    return effects
  }
  func tick(now: TimeInterval) -> [Effect] {
    let expired = pending.filter { item in
      (kind == .toast && item.duration > 0 && now - item.enqueuedAt >= Self.toastQueueTtl)
      || (item.suspendedAt.map { now - $0 >= 300 } ?? false)
    }
    pending.removeAll { item in expired.contains { $0.instanceId == item.instanceId } }
    var effects = expired.flatMap { terminal($0, reason: "expired", remove: false) }
    if let current = active {
      if let suspended = current.suspendedAt, now - suspended >= 300 {
        effects += finish(current.instanceId, reason: "expired")
      } else if let deadline = current.deadline, now >= deadline {
        effects += finish(current.instanceId, reason: "timeout")
      }
    }
    return effects
  }
  var nextDeadline: TimeInterval? {
    let age = ([active?.suspendedAt].compactMap { $0 } + pending.compactMap { $0.suspendedAt }).map { $0 + 300 }
    let ttl = kind == .toast ? pending.filter { $0.duration > 0 }.map { $0.enqueuedAt + Self.toastQueueTtl } : []
    return ([active?.deadline].compactMap { $0 } + age + ttl).min()
  }
}
