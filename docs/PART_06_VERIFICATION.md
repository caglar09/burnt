# Part 06 — Lifecycle hardening verification

Candidate implementation, not G2 PASS. Maintainer authorized Parts 06 and 07 sequentially with earlier gates open. Part 05 standalone UIKit/Android SDK checks passed (run 46701765253); modern Foundation builds failed and native smoke PR jobs were cancelled (46701812054, 46701811992). Those checks do not establish device behavior.

## Lifecycle policy
- Default dismiss on iOS owner scene background or Android owner Activity stop; transient iOS inactive / Android pause alone does not dismiss (permission and IME interruptions). Host destruction/disconnect always terminal hostLost; no cross-Activity recreation or cross-scene reattachment. Owner references weak; new requests require eligible foreground host, and are rejected while suspended.
- Opt-in resume: shown active overlay emits suspended after native cleanup, retains only descriptor and bounded current field text in process, and reconstructs native view/window on same owner return. No automatic focus/keyboard reopening, no business action replay, no persistent storage. Remaining finite toast time pauses, update duration while suspended changes remaining duration, haptic not replayed. Maximum suspension interval 300 seconds; ephemeral queued toast TTL is 15 seconds (ADR-041). Opt-in queued request can wait with no suspended event; default queued requests dismissed. Interrupted first presentation terminates instead of emitting a fabricated shown. A second interruption during resume animation does not repeat suspended.
- Scene/activity destruction, runtime disposal, suspended-memory warning or critical Android trim drops retained values. No restoration after process death. Animation/touch/dismiss callbacks use presentation epoch plus instance identity; 5s attachment/entrance watchdog rejects lost completions. JS filters illegal suspended/resumed transitions, dedupes concurrent exact-instance dismiss, and serializes reentrant event delivery. Runtime shutdown suppresses new requests/events and clears legacy plus v2 native owners.

## Automated commands
From repo root:
```sh
swiftc ios/Overlay/OverlayLaneV2.swift tests/coordinator/swift/main.swift -o /tmp/burnt-lane
/tmp/burnt-lane
kotlinc android/src/main/java/expo/modules/burnt/overlay/OverlayLaneV2.kt tests/coordinator/kotlin/Main.kt -include-runtime -d /tmp/burnt-lane.jar
java -jar /tmp/burnt-lane.jar
corepack yarn@1.22.22 install --frozen-lockfile
corepack yarn@1.22.22 build
corepack yarn@1.22.22 test --watch=false --runInBand
```
Both lane suites add remaining-duration, suspended patch/dismiss, queued opt-in/default, expiry, interruption before shown, repeated suspend while resuming and 1000 deterministic drain/stale completion iterations. JS tests cover transition order, repeated dismiss/retry, reentrant listener delivery. Coordinator workflow typechecks UIKit and Android API 35, not a device run. Frozen dependency gate unchanged.

## Native stress matrix (NOT RUN)
| Scenario | Expected |
|---|---|
| Resume dialog type synthetic text, Home, return | same instance, restored values, shown/suspended/resumed/hidden once each, no business replay |
| Resume toast 10s, background after 3s for 10s | approximately 7s remaining after resume; no repeat haptic |
| Default lifecycle + queue | terminal lifecycle for default, resume-only queued requests eligible subject to TTL/age |
| Rotate/recreate/destroy Activity or disconnect scene | hostLost or lifecycle once, no old host retained |
| Permission UI / IME / inactive scene | temporary pause alone does not tear down, verify focus and touch |
| Dismiss before animation completion, replace during resume | no stale action/animation event, shown rejects if never presented |
| JS blocked, background or timeouts | native timers/cleanup independent of JS, JS processes events when unblocked |
| Repeated subscriptions, 20 same-ID replacements, reload | terminal once, bounded references; runtime destruction suppresses events and removes windows |
| Low-memory while suspended | retained snapshots discarded; no persisted sensitive values |
| Legacy + v2, dismissAll | no overlapping dialog windows, both lanes drained; regression cases |
| Nested/later modal and keyboard | actual ordering and focus restoration, Android fallback limitation |

Use example/ Overlay / lifecycle / queue examples and Theme Lab controls; record OS/API/device, SHA, app build, event metadata only and measured focus/ordering. Do not log values or messages. Android WM focus restoration is requested by dismissing its window, not confirmed by a subsequent focus acknowledgement; verify physically. Activity recreation intentionally does not resume across owners. iOS same-scene resume and Android same-Activity return require hardware/emulator evidence; background timer execution may be delayed by OS suspension (expiry checked on return). No exit animation introduced. No memory profiler evidence yet; G2 open. 


> Maintainer scope update (2026-12-01): `example/` is now the only maintained example. The separate fixed-version Foundation Expo/bare fixtures and their dedicated CI were removed. Earlier fixture references/results are historical, not current commands or successful compatibility evidence. Use [example guide](../example/README.md) for current setup. Modern Expo/bare verification remains NOT RUN; G1/G2 stay open.
