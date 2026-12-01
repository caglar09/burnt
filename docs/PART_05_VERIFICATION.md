# Part 05 — toast renderer verification

Candidate native custom renderer, not release verification. Stacked on Part 04. Public v2 toast methods and native event channel are wired; legacy toast/alert methods remain unchanged. Native getCapabilities reports API/schema 2, dialog and toast renderer/events true, resume false. Capabilities describe implemented methods, not certified host coverage.

## Automated checks
- Renderer-v2 pure Swift/Kotlin admission tests: shared golden payload, duration bounds including persistent zero, invalid patch keys/remote asset/bool duration, icon fallback, complete patch fields.
- Coordinator-v2 pure lane tests: same logical ID replacement, stale generation, overflow, queued TTL, persistent/timeout, duration patch, exact-instance dismissal. SDK compile jobs include renderer sources. Existing JS tests and opt-in wrapper regression/complete toast patch tests; package build remains separate from native bridge/device behavior.
- Source validation is defensive at native boundary; JS validator remains canonical for complete theme schema. No user payload logging. Native UI and animation behavior must be tested on devices.

## Manual fixture matrix — NOT RUN
Use example/ Overlay / lifecycle / queue examples and Theme Lab root, RN Modal and nested Modal panels. Rebuild local native app; use public custom banner/pill/update/dismiss buttons. Record OS, device, build SHA, logs and actual UI.
| Scenario | Expected |
|---|---|
| Banner/pill top and bottom | safe-area offset, width/maxWidth, native rounded pill, text wraps/clips, no focus theft |
| Long title/message and custom font/icon | bounded lines, missing asset/font fallback, correct alpha-last color, release shrink keep rules |
| Tap / swipe / both disabled | correct terminal reason; no interception outside banner; accessibility activation |
| Persistent then update | same instance, changed content and icon/metadata, explicit duration resets timer, no duplicate shown |
| Same ID replace / queue 10 | old instance ends once, stale updates/dismiss ignored, pending TTL and overflow |
| Dismiss before shown | shown rejects, hidden settles once |
| Dialog with keyboard | above/below policy, underlying input focus, no dim/keyboard theft |
| Existing/nested/later RN Modal | actual z-order; unsupported contexts documented, never assume universal layering |
| Background/rotation/reload | default drain, no orphaned window or callback |
| Reduce motion and haptic | OS setting honored; device feedback, no repeat on rehost |

## Known constraints
- Android uses app-scoped non-focusable Dialog; belowDialog while a Burnt dialog is visible uses Activity decor fallback, which may be covered by unrelated RN Modal. No reliable public observer of later arbitrary app windows; z-order and IME behavior still a G1/03 gate.
- iOS scene-bound non-key window; actual safe-area and hit-test behavior need device verification. Multi-scene ambiguity rejects. Neither platform promises overlays over OS permission UI.
- Pill layout is compact, fully rounded (radius = half measured height); banner honors surface radius. Text maxLines caps each title/message separately. Android shadows approximate elevation; offsetX/Y and exact opacity not guaranteed. iOS shadow uses layer parameters. Haptic warning/error map to reject feedback on supported Android API (fallback on older systems); actual vibration is device/OS dependent. Haptic fires once at shown; explicit haptic update may play when already shown; rehost does not replay.
- Native animation entrance only, completion is shown boundary (not measured first frame); dismissal removes host immediately. Persistent and same-ID replacement implemented; no optional queue coalescing beyond same ID. Native font/asset lookup is uncached, bounded per view, missing resources fall back. Android resource shrinking needs app keep rules. View.tag testID requires tooling support.
- Resume, comprehensive lifecycle/race hardening, pixel-level/accessibility/device/performance evidence deferred. Do not claim full native parity or merge/release while gates are open.


> Maintainer scope update (2026-12-01): `example/` is now the only maintained example. The separate fixed-version Foundation Expo/bare fixtures and their dedicated CI were removed. Earlier fixture references/results are historical, not current commands or successful compatibility evidence. Use [example guide](../example/README.md) for current setup. Modern Expo/bare verification remains NOT RUN; G1/G2 stay open.
