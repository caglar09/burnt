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

## Part 02 implementation decisions (2026-12-01)
- ADR-017 (maintainer exception): maintainer explicitly requested Part 02 development before running Part 01 tests. G1 evidence remains BLOCKED; this authorizes starting Part 02 only, not claiming compatibility, merging or releasing. Part 01 branch is the base.
- ADR-018 (candidate): schemaVersion=2, versioned JSON envelope across platforms; native apiVersion remains 1 until v2 methods/events implemented. Capability flags require exact version and method presence. Alternatives: unversioned Record or TurboModule now; chosen to isolate transport and preserve legacy binary. Nested native token conversion remains pending.
- ADR-019 (candidate): strict validation, #RRGGBB[AA], pt/dp and scaled text, millisecond animations, atomic icon descriptor, immutable merge snapshots; null clear only nullable tokens. Registry bounded 64 per kind, configuration reset semantics documented. No dynamic colors/remote resources. 
- ADR-020 (candidate): ID/instance separation; queue limits 16/8, pending toast TTL 5s, duration 0–60s, default 5s, 64 in-flight JS per kind, resume max age 5min. Same ID show replaces; explicit update resets timer only if duration provided. Native enforcement later. UTF-16 length and no surrogate split.
- ADR-021 (candidate): role and appearance separate; warning maps default role/warning appearance; static loading/disabled flags, no async updateDialog contract. New handles require actual native support; old web and toast/alert untouched. Legacy wrappers opt in via v2-only fields. New getCapabilities/resolveTheme safe on web/missing module.
- Verification: tests and golden JSON fixtures authored; actual results tracked in acceptance evidence, not inferred from code. Review candidate contract before Part 03.

## Part 03 decisions (2026-12-01)
- ADR-022 (maintainer exception): Part 03 implementation authorized by maintainer after Part 02 report. Earlier validation gates remain open; not release approval.
- ADR-023 (candidate): one active owning scene/activity context per module runtime; reject ambiguous foreground scenes/owner switch while busy rather than choose unrelated UI. Per-context multi-scene explicit host selection future work.
- ADR-024 (candidate): use pure lane state machines with ordered remove -> terminal -> present effects; native scheduler monotonic, no per-frame JS. Same logical dialog ID cannot coexist within a lane; replace policy can replace active same ID; duplicate pending ID rejects. Same toast ID replaces active or queued generation; pending replacement keeps position and fresh TTL. Probe shown at attachment boundary; final renderer first-visible-frame semantics pending.
- ADR-025 (candidate, G1 still open): Android aboveDialog application Dialog with NOT_FOCUSABLE/NOT_TOUCH_MODAL, no dim; belowDialog while Burnt dialog visible uses Activity decor fallback, not universal RN Modal coverage. Rehost toast across Burnt dialog changes without new shown or timer reset. Later RN Modal z-order and IME/focus behavior unverified. No reflection/overlay permission.
- ADR-026 (candidate): internal coordinatorProbe* bridge and fixed placeholder views only; leave production capability flags false until renderer support implemented. No resume in probe, default lifecycle drains; Part 06 hardens state. Part 03 native bridge is experimental and not public JS API.

## Part 04 decisions (2026-12-01)
- ADR-027: maintainer authorized 04 then 05 despite outstanding native/device gates. Previous host compilation does not establish modal/IME runtime behavior.
- ADR-028 (candidate): native v2 dialog methods/capabilities enabled for compiled implementation; resume remains false. Keep legacy renderer and reject cross-path overlapping dialogs instead of racing independent windows; dismissAllDialogsV2 drains both on UI thread. Entire-card scroll fallback keeps footer reachable on constrained screens. Entrance animation marks shown at completion; no exit animation in initial slice. Native defensive admission plus bounded style parsing, not full nested schema equivalence.

## Part 05 decisions (2026-12-01)
- ADR-029 (candidate): native banner/pill uses existing non-key/non-focusable window ownership. Pill is fully rounded and compact; banner respects radius. MaxLines per text; Android elevation approximates shadow, offset/opacity parity not guaranteed. Haptic once after first shown and on explicit visible haptic patch, no replay during rehost.
- ADR-030 (candidate): complete v2 toast patch applies to same descriptor/instance; duration-only changes reset timer, queued update preserves enqueue time. Rehost guarded by renderer identity and generation. Native admission validates patch keys and critical icon/identity/duration; theme schema still canonical JS. Entrance-only animation. Android later modal ordering and belowDialog fallback not certified. Resume and hardening remain Part 06.

## Part 06 decisions (2026-12-01)
- ADR-031: maintainer authorized Parts 06/07 sequentially while prior verification gates remain open. No G2/release approval.
- ADR-032 (candidate): same runtime and identical scene/Activity owner only; visible opt-in requests suspend, snapshot bounded text in process and pause remaining timer; opt-in queued requests wait without fabricated events, default queued dismiss, ephemeral TTL unchanged. First-presentation interruption terminal. No cross-owner reattachment, no process-death persistence; 300s max suspension, critical memory drops suspended state. Inactive/pause alone does not dismiss. Resume reconstructs view without automatically reopening keyboard.
- ADR-033 (candidate): presentation epoch independent of logical instance, 5s watchdog, invalidate renderer callbacks on cleanup, suppress duplicate suspend during interrupted resume; JS alternating transitions, subscription epoch, reentrant event serialization and exact-instance dismissal dedupe. Legacy iOS coordinator module-scoped instead of global singleton, runtime destroy disposes both lanes. No consumer payload logging. Actual focus restoration and device races still open.

## Part 07 decisions (2026-12-01)
- ADR-034 (candidate): extend modern local-tarball Foundation fixture with independent Theme Lab screen, retain legacy example unchanged. Scope editor uses actual registry and explicitly resets fixture-owned configuration. Bottom-sheet host is transparent RN Modal, not a third-party dependency. Metadata-only diagnostics; no raw input values/messages. No new public SDK API.
- ADR-035 (candidate): generic generated icon and pinned OFL sample font/notice installed only in generated fixture projects, not the library or a consuming app. Android keep XML, iOS resource phase/UIAppFonts; no runtime downloads. Typed example tests use real normalizer/registry, resource source checks do not certify native linking. Modern frozen build blocker remains.

## Example consolidation (2026-12-01)
- ADR-036 (maintainer-directed; supersedes fixture selection in ADR-034/035 and Part 01): remove separate Foundation Expo/bare projects and fixed-version CI; consolidate the Theme Lab, public overlay/lifecycle/queue scenarios and legacy regression screen in the existing `example/` native application. Retain its dependency declarations and lockfiles; use local source aliases and existing native autolinking. Remove obsolete isolated banner PoC; public renderers cover the equivalent layering scenarios. Resource setup stays optional and restricted to `example/`. Independent modern/bare compatibility and release validation remain outstanding; no G1/G2/G3 closure.

- ADR-037: SDK 47 compatibility repair. Native capability constant is sourced from the same descriptor as getCapabilities; sync JS contract unchanged. Use the legacy Expo EventEmitter wrapper for legacy JSI/proxy modules, direct native subscription for modern modules. Never infer capability from method presence alone. On iOS allow an active AppDelegate-owned normal window when no UIWindowScene exists; do not fall back in ambiguous scene apps. Actual runtime proof pending.

- ADR-038: retain whole-card overflow scrolling (including footer) rather than introduce sticky action semantics. Preserve intrinsic text heights, bound textarea height and scroll internally, constrain viewport to available height, reveal focused/invalid fields and inline validation. Overflow remains reachable even with scrollable:false. No new public API or dependency. Device testing required.

- ADR-039 (maintainer-approved, supersedes ADR-038 scrolling mode): custom dialogs pin the icon/title/separator header and action footer, message/fields/errors in a scrollable body. Measure intrinsic region heights within safe-area/IME/maxHeight constraints; if fixed chrome exceeds the cap or remaining body is less than min(intrinsic body,44pt/dp), use outer whole-card scroll so every field/action is reachable. Keep the same input views during resize and preserve scroll position where possible; keyboard stays open while scrolling. Watermark/leading icon now belongs to title header, not long message. No new theme token or dependencies; legacy renderer unchanged. Actual device layout and gesture evidence pending.

- ADR-040 (maintainer-approved): Behavior Lab is example-only guided testing rather than shared configuration toggles. Each scenario owns its settings, unique run-prefixed logical IDs, actual handle/event assertions and bounded run duration. Window ordering, keyboard visibility, gesture feel and JS-block visual timing require explicit human observation; automatic checks alone give CHECK. Cancel/reset cleans overlays and ignores stale session callbacks. Keep metadata only, no prompt values or persistent report store. No SDK or dependency changes.

- ADR-041 (maintainer-requested review fixes; supersedes the pending toast TTL in ADR-020 and the probe bridge in ADR-026): pending toast TTL is 15s instead of 5s. At 5s, equal to the default duration, a default toast queued behind another with a different id always expired before presentation. 15s lets it take its turn while still bounding a burst. Exported OVERLAY_LIMITS.toastQueueTtlMs follows. Internal coordinatorProbe* methods and onCoordinatorProbeEvent are removed. The Android banner is rehosted when the owning window width changes without Activity recreation, and its width excludes side insets.
- ADR-042: maintainer requests Expo-free integration on independent feat/expo-free-native-module branch and example-bare package. Preserve prior branch as Expo baseline. Use RN-native module adapters and New Architecture interop initially; no claim of Codegen TurboModule implementation. Remove Expo runtime/build/tool dependencies from SDK manifest, retain internal Android package namespace to avoid unrelated renderer churn. Bare template version applies only to example; consume local packed SDK through normal autolinking. CI/device gate remains open.
- ADR-043 (maintainer-requested; supersedes the example-bare part of ADR-042 and the Expo example host of ADR-031): one example app. `example/` is now an RN 0.83.10 CLI host without Expo, keeps the Theme Lab, Behavior Lab, Legacy API and Auto Suite screens and runs the library from source. `example-bare/` is removed. The example has no web target.
