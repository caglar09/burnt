# Project state

Last planning update: 2026-12-01.
Baseline: `2b5b4f9649cc6526ca809c3d2ef9ab45252b7d46` (master after PR #1 merge).
Scope: Burnt library only. Part 01 implementation in progress; no consuming-app changes.

| Part | Status | Evidence |
|---|---|---|
| 01 Foundation | BLOCKED / IN PROGRESS | Compatibility slice, fixture and probe authored; native/JS gate not verified |
| 02 Theme engine | NOT STARTED | Proposed contract docs |
| 03 Coordinator | NOT STARTED | Existing fork coordinator is baseline only |
| 04 Dialog renderer | NOT STARTED | Existing basic dialogs are baseline only |
| 05 Toast renderer | NOT STARTED | Legacy paths only |
| 06 Lifecycle | NOT STARTED | No new state-machine tests |
| 07 Theme Lab | NOT STARTED | Legacy example only |
| 08 Release | NOT STARTED | No modern release/performance evidence |

Current focus: Part 01 on feat/part-01-foundation. Do not begin dependent parts until gate evidence is recorded. Previous PR #1 native smoke result applies only to prior environment.

## Open issues / decisions
- Select exact supported RN/Expo versions and bridge strategy after compatibility spike.
- Confirm Android toast host strategy via public APIs across modal/IME scenarios.
- Finalize schema, ID/update/queue semantics, length metric and error behavior in Part 02.
- Confirm release build fixtures use local package, toolchain/lockfiles reproducible.
- Hardware/accessibility/performance tests not run.

## Handoff template
Part / status / commit / changes / tests actually run / evidence / blockers / decisions / next step. Record failed commands and incomplete items. Never overwrite prior evidence with a blanket completion statement.

## Part 01 handoff (2026-12-01)
- Baseline inspected at 0c20e6dd59fb6d0fd2c412e1988aecbec31df7bf. Candidate SDK 55.0.32 / RN 0.83.10 / Core 55.0.27; retain Expo adapter pending evidence.
- Lazy native resolution, missing-method guard, fallback method names and AGP namespace/publishing compatibility edits. Legacy rendering preserved by intent, not yet regression-tested.
- Local tarball Expo fixture and isolated Android public Dialog probe added; bare bootstrap and modern CI definitions added subsequently; native wiring, generated lockfile, CI results and hardware checks still pending.
- Local environment: Node 22.16.0/npm 10.9.2; GitHub DNS resolution failed for git ls-remote, npm registry unavailable. Dependency install, TS/Jest, iOS/Android build and runtime NOT RUN. Do not merge or advance Part 02 until G1 passes.
