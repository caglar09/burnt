# Architecture

## Layering and responsibilities
Consumer -> public TypeScript API -> validation/Theme Resolver/Request Manager/Event Registry -> transport adapter -> platform-native coordinator -> dialog/toast renderer and resource resolver. No React root or JSX is mounted by native overlays. Keep SDK independent of the consuming app's business semantics. Generic defaults and caller-provided strings/assets are allowed.

- JS API: normalized immutable descriptors, safe capability lookup, handles, event subscriptions, theme snapshots; no UI rendering.
- Transport: Expo Modules initially; isolate Promise/event conversion from native core. Native core completion handlers and data structures must not depend on Expo where practical. TurboModule transport is an alternative only if compatibility evidence justifies porting; no two competing transports in initial release.
- Coordinator: native main/UI-thread serialized state, host ownership, request identity, ordering, bounded queues, lifecycle, exactly-once settlement and disposal. Dialog and toast lanes are separate, sharing a presentation context and ordering policy.
- Renderers: Swift/UIKit, Kotlin/Android Views; native controls, animations, layout and accessibility. No SwiftUI, Compose, Fabric component or C++ renderer required.
- Resource resolver: host-supplied bundled asset/font resolution with bounded caches and safe fallback; no remote loading.
- Events: versioned terminal reason and instance identity; no sensitive content in diagnostics.

## iOS
Use scene-bound UIWindow hosts, not one global window. Resolve an eligible foreground scene, with explicit host selection where multiple scenes are ambiguous; never choose an unrelated scene silently. Interactive dialog window can become key when needed; retain weak prior key window and restore only if still valid in the same scene. Toast host is non-key, touch passthrough outside the banner, no dimming; never steal IME focus. Use scene lifecycle and disconnect notifications. Window levels relative to app windows; not a promise to cover OS permission UI or keyboard. Validate both toastLayer policies, nested presentation, and newer modal opened after toast. Lazy/reusable hosts with teardown and memory warning cleanup.

## Android
Activity-backed Dialog window for interactive dialogs. Elevation in Activity.decorView cannot cross a separate RN Modal window. Validate an app-scoped non-focusable, non-dimming, banner-sized native window using public WindowManager/Dialog APIs and valid token; outside touches pass through, banner touches may dismiss, no SYSTEM_ALERT_WINDOW. Verify topmost application dialog host and IME behavior; compare PopupWindow/explicit host attachment if necessary. No private window reflection; if no public solution covers a host, report unsupported behavior or use explicit host integration with documented limits (G1 decision). Handle bad tokens, destroyed/paused activities, insets and configuration changes. Do not claim universal z-order; document tested window contexts. Android Views, not ToastAndroid, for custom banners/pills; keep legacy system path.

## Boundaries and coexistence
Legacy alert/toast/dismissAllAlerts and existing dialog wrappers remain available. Do not claim custom lifecycle events for legacy SPIndicator/ToastAndroid unless supported. New handles use custom renderers. One active dialog and one active toast per supported context by default. Shared ordering policy does not mean one common FIFO. All mutations serialized on main/UI thread; no locks across callbacks, no native views retained when suspended. Do not call user JS callbacks under a native state lock.

## Suggested modules (adjust after source audit)
- src: public APIs, types, theme resolver, capability loader, handle/event registry, transport
- ios/Overlay: host manager, coordinator, state model, dialog renderer, toast renderer, resources
- android/.../overlay: corresponding modules, separate host strategies
- example: Theme Lab and native-host scenarios; independent modern bare RN fixture if needed
- tests: JS contract, native state machine, integration and benchmark fixtures

## Failure behavior
Typed errors for invalid descriptors, missing capability, unsupported host and rejected queue requests; terminal dismissal reasons for accepted requests. No force unwrap/unchecked cast on consumer data. No automatic business-action execution, no replay after process death, no permission outside app. Document limitations instead of pretending rendering parity.

Part 03 candidate implementation: OverlayLaneV2 is transport-neutral state; OverlayCoordinatorV2 owns native hosts per module runtime. Internal probe bridge uses v2 JSON envelope and distinct events. iOS rejects ambiguous active scenes, creates separate key/non-key windows; Android uses application Dialog for above and Activity decor fallback for below while probe dialog visible. This fallback does not prove ordering across RN Modal or later windows. No renderer support claimed. See PART_03_VERIFICATION.md and ADR-022–026.

Parts 04/05: native CustomDialogV2/CustomToastV2 consume normalized descriptor snapshots, shared OverlayStyleV2 resource helpers, separate native admission validation, and module-owned coordinator. Public v2 bridge enabled in candidate binaries. Legacy path retained; actual UI/host and modern compatibility gates open. No React-rendered native overlay.

Part 06 candidate: lane-owned suspension and remaining time, per-presentation epochs, bounded watchdog, weak same-owner metadata, runtime-owned legacy iOS coordinator, renderer invalidation and input snapshots. Owner disconnect/destroy never reattaches to another host. No durable input state or automatic business replay.

Part 07: isolated modern fixture Theme Lab uses public API only, typed sample builders and real native previews; no React content inside native renderer. Optional build-time resource installer restricted to generated fixture projects, no SDK runtime dependency or app-specific asset.


> Maintainer scope update (2026-12-01): `example/` is now the only maintained example. The separate fixed-version Foundation Expo/bare fixtures and their dedicated CI were removed. Earlier fixture references/results are historical, not current commands or successful compatibility evidence. Use [example guide](../example/README.md) for current setup. Modern Expo/bare verification remains NOT RUN; G1/G2 stay open.
