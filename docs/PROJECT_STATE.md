# Project state

Last planning update: 2026-12-01.
Baseline: `2b5b4f9649cc6526ca809c3d2ef9ab45252b7d46` (master after PR #1 merge).
Scope: Burnt library only. This commit adds documentation, not implementation.

| Part | Status | Evidence |
|---|---|---|
| 01 Foundation | NOT STARTED | Baseline inspection only; modern matrix unverified |
| 02 Theme engine | NOT STARTED | Proposed contract docs |
| 03 Coordinator | NOT STARTED | Existing fork coordinator is baseline only |
| 04 Dialog renderer | NOT STARTED | Existing basic dialogs are baseline only |
| 05 Toast renderer | NOT STARTED | Legacy paths only |
| 06 Lifecycle | NOT STARTED | No new state-machine tests |
| 07 Theme Lab | NOT STARTED | Legacy example only |
| 08 Release | NOT STARTED | No modern release/performance evidence |

Current focus: Part 01. Do not begin dependent parts until gate evidence is recorded. Previous PR #1 native smoke result applies only to prior environment.

## Open issues / decisions
- Select exact supported RN/Expo versions and bridge strategy after compatibility spike.
- Confirm Android toast host strategy via public APIs across modal/IME scenarios.
- Finalize schema, ID/update/queue semantics, length metric and error behavior in Part 02.
- Confirm release build fixtures use local package, toolchain/lockfiles reproducible.
- Hardware/accessibility/performance tests not run.

## Handoff template
Part / status / commit / changes / tests actually run / evidence / blockers / decisions / next step. Record failed commands and incomplete items. Never overwrite prior evidence with a blanket completion statement.
