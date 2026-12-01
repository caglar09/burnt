import Foundation

typealias Lane = OverlayLaneV2
func request(_ id: String, _ instance: String? = nil, at: Double = 0, duration: Double = 0) -> Lane.Request {
  Lane.Request(id: id, instanceId: instance ?? id, enqueuedAt: at, duration: duration)
}
func events(_ effects: [Lane.Effect]) -> [[String: Any]] {
  effects.compactMap { if case .event(_, let value) = $0 { return value }; return nil }
}
func state(_ effects: [Lane.Effect], _ expected: String, _ reason: String? = nil) {
  let e = events(effects)
  precondition(e.count == 1 && e[0]["state"] as? String == expected)
  if let reason = reason { precondition(e[0]["reason"] as? String == reason) }
}
let d = Lane(.dialog)
let t = Lane(.toast)
precondition(d.admit(request("d0")).error == nil)
precondition(t.admit(request("t0", duration: 0)).error == nil)
state(d.markShown("d0", now: 0), "shown")
state(t.markShown("t0", now: 0), "shown")
precondition(d.markShown("d0", now: 1).isEmpty)
precondition(d.admit(request("reject"), policy: "reject").error == "ERR_DIALOG_ACTIVE")
precondition(d.admit(request("d0", "duplicate")).error == "ERR_DIALOG_ACTIVE")
for i in 1...16 { precondition(d.admit(request("d\(i)")).error == nil) }
precondition(d.pending.count == 16 && d.admit(request("overflow")).error == "ERR_QUEUE_FULL")
let replace = d.admit(request("replacement"), policy: "replace")
state(replace.effects, "hidden", "replaced")
precondition(replace.effects.count == 3)
if case .remove = replace.effects[0] {} else { fatalError("cleanup must precede terminal") }
if case .present = replace.effects[2] {} else { fatalError("presentation must follow terminal") }
precondition(events(replace.effects)[0]["sequence"] as? Int == 2)
precondition(d.pending.count == 16)
precondition(d.finish("d0", reason: "back").isEmpty)
precondition(d.dismiss(id: "replacement", instanceId: "stale").isEmpty)
state(d.dismiss(id: "d2", instanceId: "d2"), "hidden", "programmatic")
state(d.finish("replacement", reason: "programmatic"), "hidden", "programmatic")
precondition(d.active?.id == "d1")
precondition(t.active?.id == "t0")
let drained = d.drain(reason: "lifecycle")
precondition(events(drained).count == 15 && d.isEmpty && d.drain(reason: "lifecycle").isEmpty)
precondition(t.active?.id == "t0")
for i in 1...8 { precondition(t.admit(request("t\(i)", at: 0, duration: 2)).error == nil) }
precondition(t.admit(request("overflow", duration: 2)).error == "ERR_QUEUE_FULL")
let queuedReplacement = t.admit(request("t2","t2-new",at: 2,duration: 2))
state(queuedReplacement.effects,"hidden","replaced")
precondition(t.pending[1].instanceId == "t2-new")
let expired = events(t.tick(now: 5))
precondition(expired.count == 7 && expired.allSatisfy { $0["reason"] as? String == "expired" })
precondition(t.pending.count == 1 && t.pending[0].instanceId == "t2-new")
let rep = t.admit(request("t0","t0-new",at: 5,duration: 3))
state(rep.effects,"hidden","replaced")
precondition(t.markShown("t0", now: 5).isEmpty)
state(t.markShown("t0-new", now: 5), "shown")
precondition(t.nextDeadline == 7)
precondition(t.updateDuration(id:"t0",instanceId:"t0",duration:0,now:6) == nil)
precondition(t.updateDuration(id:"t0",instanceId:"t0-new",duration:4,now:6)?.deadline == 10)
precondition(t.updateDuration(id:"t0",instanceId:nil,duration:nil,now:7)?.deadline == 10)
state(t.tick(now:7),"hidden","expired")
precondition(t.nextDeadline == 10)
precondition(t.updateDuration(id:"t0",instanceId:nil,duration:0,now:8)?.deadline == nil)
precondition(t.tick(now:100).isEmpty && t.nextDeadline == nil)
state(t.dismiss(id:"t0",instanceId:nil),"hidden","programmatic")
precondition(t.isEmpty)
let timeout=Lane(.toast)
_ = timeout.admit(request("timed",duration:2)); _ = timeout.markShown("timed",now:4)
precondition(timeout.tick(now:5).isEmpty)
state(timeout.tick(now:6),"hidden","timeout")
precondition(timeout.isEmpty && timeout.tick(now:100).isEmpty)
print("Swift coordinator lane tests passed")
