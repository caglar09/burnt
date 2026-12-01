# Architecture decision log

Status meanings: accepted = agreed planning direction, proposed = requires validation or explicit contract decision. None imply implemented.

| ID | Status | Decision | Rationale |
|---|---|---|---|
| ADR-001 | accepted | Burnt library only | Generic SDK, no app migration or business logic |
| ADR-002 | accepted | UIKit + Android Views | Native overlay/control behavior with minimal UI dependencies |
| ADR-003 | accepted | Preserve legacy public API/defaults | Existing consumers should not break; new handle API additive |
| ADR-004 | accepted | Separate native dialog/toast lanes and hosts | Focus, lifecycle and overload semantics differ |
| ADR-005 | proposed | Expo adapter initially, bridge-neutral core | Existing code reuse; TurboModule only if spike justifies |
| ADR-006 | proposed | Android non-focusable app-window toast | Decor overlay alone cannot cross RN Modal; G1 public-API spike mandatory |
| ADR-007 | accepted | Global/named/per-call theme snapshots | Generic customization and predictable updates |
| ADR-008 | accepted | Bundled native assets/fonts and safe fallbacks | No arbitrary JSX or remote image dependencies |
| ADR-009 | accepted | Process-local resume only; default dismiss | Avoid stale host or dead-runtime promise restoration |
| ADR-010 | proposed | Instance IDs and bounded lanes, exact queue bounds TBD | Stale callbacks and overload prevention |
| ADR-011 | accepted | Capability-safe native module resolution | Old/missing native binaries must not crash during import |
| ADR-012 | accepted | Evidence-gated parts and release | Build, runtime and performance claims require actual tests |
| ADR-013 | accepted | Native renderer parity, not pixel identity | Platform typography/accessibility differences |
| ADR-014 | accepted | Legacy web preserved; new web overlay out of scope | Focus on native iOS/Android |
| ADR-015 | proposed | Loading state + role/appearance separation | Decide async update/settlement contract before implementation |

For each new decision record date, context, alternatives, tradeoffs, chosen behavior, validation evidence and affected contracts. Changing an accepted public contract requires compatibility analysis and explicit review.

## Part 01 candidate decisions (2026-12-01)
- ADR-016 (proposed): Pin SDK 55.0.32/RN 0.83.10/Core 55.0.27 based on SDK 55 upstream metadata, rather than silently upgrade to a newer RN line. Validation: pending registry resolution and native builds.
- ADR-011 implementation slice: resolve Burnt only on invocation, preserve receiver, guard missing methods, report ERR_NATIVE_UNAVAILABLE / ERR_UNSUPPORTED_CAPABILITY. Async dialog methods reject, legacy void methods report errors on invocation; Android ToastAndroid remains independent. No public getCapabilities/schema yet (Part 02).
- ADR-006 remains proposed: isolated fixture-only Activity Dialog with NOT_FOCUSABLE/NOT_TOUCH_MODAL. No universal ordering claim; compare explicit host attachment or PopupWindow if modal or IME fails.
