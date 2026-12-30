# Overlay lifecycle and concurrency

State changes occur on native main/UI thread; immutable request metadata and instance IDs prevent stale callbacks. A logical id can be reused; instanceId cannot. Context is eligible scene/activity plus runtime ownership. No global strong host references.

```mermaid
stateDiagram-v2
  [*] --> queued
  queued --> presenting
  presenting --> visible
  visible --> suspended
  suspended --> presenting
  queued --> dismissing
  presenting --> dismissing
  visible --> dismissing
  suspended --> dismissing
  dismissing --> completed
  completed --> [*]
```

Accepted request must have exactly one terminal result. Reject invalid or rejected-before-acceptance requests using typed errors. Settle result after view/window dismissal and focus restoration; cleanup native references before notifying caller or presenting next. Guard animation completions, timers, event emissions and callbacks by generation. Idempotent dismiss and dismissAll; atomically snapshot and drain requests, not subsequently created ones. Never invoke a cancel business action for replace, background or programmatic dismissal.

## Dialog lane
Default enqueue; bounded FIFO (16 pending; native enforcement pending). replace settles active instance with replaced, then new request becomes next; document queued policy, do not implicitly drop pending requests. reject returns ERR_DIALOG_ACTIVE. Explicit dismiss handles active or queued instance, including before presentation. Debounce repeat action taps; loading/disabled states must not permit duplicated result. Validation only for configured action role. Queue overflow rejects deterministically; no starvation or leaks.

## Toast lane
Default one visible per context; same logical ID show replaces with a distinct generation; explicit update remains in-place. Coalesce identical pending notifications only when configured. Bound 8 queued; pending ephemeral TTL 15 seconds (ADR-041); native enforcement pending. Never serialize a burst of stale errors for minutes. Persistent duration 0 is custom-only; dismiss or replacement must release resources. Native timer starts at shown; monotonic time, cancel on dismiss/suspend/update as applicable. No repeating JS timers for animation. Tap/swipe restricted to banner, no outside interception. Dismiss reasons include timeout/tap/swipe/replaced/expired/lifecycle/programmatic.

## Host lifecycle
Default dismiss when host lost or backgrounded. Opt-in resume stores only descriptor, field values and owner metadata in process; release native view/window and cancel timers while suspended. Resume only in valid host, same runtime, same context or explicitly approved reattachment; preserve input and avoid duplicate shown/result (use resumed event). Activity recreation must not retain prior Activity. Scene disconnect and JS runtime destruction clean all resources. Process death does not restore promises or sensitive input. No stale automatic re-presentation; optional caller cancellation and age limit. System permission, keyboard and other foreground UI may temporarily change host state; distinguish inactive from background and define policy in tests. Native cleanup works even if JS is busy.

## Events and diagnostics
Subscribe before issuing requests; events include logical id, instanceId, monotonic sequence and reason. Shown exactly once for first display, resumed separately, hidden/failed terminal once (including never-shown cancel semantics). Reentrant callers are handled after state transition. Every promise reaches terminal state for surviving runtime; runtime shutdown releases references without trying to call a dead runtime. No prompt content in logs.

## Required race tests
Dismiss during presenting, rapid double tap, replace + delayed animation, duplicate id + stale timer, dismissAll + new request, host loss mid-queue, rotation, background while input focused, runtime reload, repeated event subscriptions, JS blocking after visible, toast while dialog and keyboard open, modal presented after toast. Assert queue bounds, event order, timer disposal, weak host release, exact-once result and no leaked callbacks.

Part 02 wire contract: see [API](API_CONTRACT.md). JS event routing has a 64 in-flight limit per kind and ignores stale generations. Native queue, focus restoration, cleanup, exact-once event production, TTL and process-local resume are NOT implemented by the registry/transport slice; Parts 03/06 must supply and verify them. Resume max age 5 minutes. No native feature flags enabled until implementation is available.

Part 03 candidate: pure native lanes now implement 16/8 pending bounds, exact-instance dismissal, reject/replace, pending toast TTL, timeout and duration updates, cleanup-before-terminal effects and drain. Duplicate dialog logical IDs reject except active replacement; pending toast same ID replaces in place with fresh enqueue time. Internal probe only, attached/layout shown boundary. Default background/host loss drains; resume, event robustness, actual focus/IME and runtime races remain open for Parts 03/06 verification. Production flags false.

Part 04: public dialog bridge enabled, entrance animation completion emits shown if instance still current. Legacy and custom dialog lanes mutually exclude while busy; dismissAllDialogsV2 drains both. Immediate window teardown precedes terminal event; actual IME/focus and runtime evidence pending.

Part 05: public toast renderer uses native lane timers and full patches, entrance completion marks shown, exact-instance event guard includes Android renderer identity across rehost; same instance and timer retained across Burnt dialog layer changes. Persistent zero, replacement and TTL use existing lanes. Native dismissal immediately removes host. Resume not advertised; actual device lifecycle and external-modal ordering remain unverified.

Part 06 candidate: same-owner process-local resume (shown -> suspended -> resumed), max 300s suspension; queued opt-in retains descriptor without suspended event, default queued dismiss; presenting first time interrupted ends lifecycle. Finite remaining duration paused; patch while suspended sets remaining; no repeat haptic. Current input bounded to 16384 UTF-16 units/field (or explicit lower maxLength) in RAM only, no auto keyboard reopening. Scene disconnect/Activity destruction, critical memory while suspended and runtime disposal terminal/cleanup; no cross-owner reattachment. Inactive/pause alone ignored. Native presentation epochs and watchdog guard stale callbacks; JS tracks alternating suspend/resume, event subscription epoch, serializes reentrant delivery and dedupes exact-instance dismiss. Candidate flag true, G2 still open. See PART_06_VERIFICATION.md.
