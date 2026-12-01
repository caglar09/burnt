# Public API contract (v2 candidate, Part 02)

Part 02 implements the TypeScript contract and transport abstraction; native custom rendering is not implemented. Contract version and serialized native schema must be agreed before renderer work; no silent breaking change. See [Theme contract](THEME_CONTRACT.md) and [Lifecycle](OVERLAY_LIFECYCLE.md).

## API surfaces
```ts
Burnt.configure(config): Promise<void>
Burnt.registerTheme(kind, id, theme): Promise<void>
Burnt.getCapabilities(): Capabilities
Burnt.resolveTheme(kind, selection?): DeepReadonly<ThemeByKind[typeof kind]>
Burnt.dialog(options): Promise<DialogResult>
Burnt.confirm(options): Promise<boolean>
Burnt.prompt(options): Promise<string | null>
Burnt.showDialog(options): DialogHandle
Burnt.dismissDialog(id): Promise<void>
Burnt.dismissAllDialogs(): Promise<void>
Burnt.showToast(options): ToastHandle
Burnt.updateToast(id, patch): Promise<void>
Burnt.dismissToast(id): Promise<void>
Burnt.dismissAllToasts(): Promise<void>
Burnt.addToastListener(listener): Subscription
Burnt.addDialogListener(listener): Subscription
```
Source of truth for exact exported types is src/v2/api.types.ts and src/v2/theme.types.ts. Existing toast(), alert(), dismissAllAlerts() retain original default renderer/return semantics; opt into new renderer explicitly. New events/handles guaranteed only by new APIs. Existing dialog/confirm/prompt delegate to shared core with equivalent defaults and return types. Legacy web exports remain operational; new native-only features report unsupported. No forced migration.

```ts
type Capabilities = {
  nativeAvailable: boolean;
  apiVersion: number | null;
  schemaVersion: number | null;
  dialogTheming: boolean;
  dialogHandles: boolean;
  dialogEvents: boolean;
  toastBanner: boolean;
  toastEvents: boolean;
  lifecycleResume: boolean;
};
type DismissReason = 'backdrop' | 'back' | 'programmatic' |
  'replaced' | 'lifecycle' | 'timeout' | 'tap' | 'swipe' |
  'overflow' | 'expired' | 'hostLost';
type DialogResult =
  | { status: 'action'; actionId: string; values: Record<string,string> }
  | { status: 'dismissed'; reason: DismissReason };
type OverlayEvent = {
  id: string; instanceId: string; sequence: number;
  state: 'shown' | 'hidden' | 'failed' | 'suspended' | 'resumed';
  reason?: DismissReason; code?: string; result?: OverlayDialogResult;
};
type DialogHandle = {
  id: string; instanceId: string;
  shown: Promise<void>; result: Promise<DialogResult>;
  dismiss(): Promise<void>;
};
type ToastHandle = {
  id: string; instanceId: string;
  shown: Promise<void>; hidden: Promise<OverlayEvent>;
  update(patch: ToastPatch): Promise<void>;
  dismiss(): Promise<void>;
};
type Subscription = { remove(): void };
```

## Dialog options
```ts
type DialogOptionsV2 = {
  id?: string;
  title?: string | null; message?: string | null;
  icon?: BurntIcon | LegacyDialogIcon;
  themeId?: string; theme?: DeepPartial<BurntDialogTheme>;
  actions: BurntAction[]; fields?: BurntField[];
  testID?: string; accessibilityLabel?: string;
  dismissOnBack?: boolean; dismissOnBackdrop?: boolean;
  lifecycle?: 'dismiss' | 'resume';
  queuePolicy?: 'enqueue' | 'replace' | 'reject';
};
type BurntAction = {
  id: string; title: string;
  role?: 'default' | 'cancel' | 'destructive';
  appearance?: string; style?: LegacyActionStyle | 'warning';
  testID?: string; accessibilityLabel?: string;
  disabled?: boolean; loading?: boolean; validatesFields?: boolean;
};
type BurntField = {
  id: string; type: 'text' | 'textarea'; value?: string;
  placeholder?: string; label?: string; required?: boolean;
  maxLength?: number; keyboardType?: string; autoCapitalize?: string;
  validationMessage?: string; testID?: string; accessibilityLabel?: string;
};
```
Legacy enum icons and styles map to descriptor/role defaults. Visual appearance never determines business action semantics; cancel bypasses validation by default. At least one nonblank title or message, at least one valid unique action, unique field IDs. Invalid input yields documented error, never native crash. Blank action labels are rejected or replaced only by an explicitly configured localized fallback; never silently discard the last action. Preserve optional/empty prompt submission and explicit cancel distinction. Specify length metric consistently (proposed UTF-16 code units without splitting surrogate pairs; test IME composition). Add native loading state that prevents duplicate actions; define ownership and completion semantics before exposing updateDialog or async action APIs. Default action result settles after native dismissal/focus restoration, not before. Dialog handle targets its exact instance; stale handles must not dismiss replacements. By-id calls intentionally target current logical ID.

## Toast options
```ts
type ToastOptionsV2 = {
  id?: string; title: string; message?: string;
  duration?: number; // seconds; 0 means persistent for custom renderer
  themeId?: string; theme?: DeepPartial<BurntToastTheme>;
  layout?: 'pill' | 'banner'; // native layout uses legacy toast()
  icon?: BurntIcon; haptic?: 'success' | 'warning' | 'error' | 'none';
  testID?: string; accessibilityLabel?: string; lifecycle?: 'dismiss' | 'resume';
};
```
Validate finite nonnegative duration, cap positive durations by documented policy. Legacy Infinity behavior stays in legacy path; do not reinterpret it. For new API, custom layouts default to finite documented duration, same logical id replaces or updates according to explicit policy. Update may reset timer only by contract; no duplicate shown event on in-place update. A persistent toast may be dismissed any time; no unbounded waiting queue. Promise for shown settles on actual presentation/animation boundary (define in Part 02); if never shown, rejects with documented code. Hidden terminal settles even if request was cancelled before show. Catch internal unobserved promises to avoid unhandled rejection; user-visible promises remain useful. Events ordered per instance and deduped using sequence, not timestamps alone.

## Availability and errors
Module import must not throw when native Burnt is absent or older. Resolve optional module safely and gate features by capability/schema; unsupported APIs fail predictably. Do not fall back to a different renderer silently when semantic contract cannot be honored. Error codes include ERR_NATIVE_UNAVAILABLE, ERR_UNSUPPORTED_CAPABILITY, ERR_INVALID_OPTIONS, ERR_DIALOG_ACTIVE, ERR_HOST_UNAVAILABLE, ERR_QUEUE_FULL. Runtime destruction invalidates handles. Subscription cleanup is idempotent. Do not log prompt values, user messages or localized text by default.

## Implemented contract decisions (2026-12-01)
- Schema version 2, native API version 2 required for custom capability flags. Part 02 binaries report apiVersion 1/schemaVersion 2 with every custom feature false; older unversioned binaries report null versions. On web nativeAvailable=false. Missing method/flag/version never implies support.
- New dialog/confirm/prompt inputs are opt-in when v2-only options are present; ordinary legacy calls remain on their existing platform paths. For exact v2 result typing or selection of global configuration without explicit options, use showDialog. Existing toast/alert/dismissAllAlerts always stay legacy. New showToast uses banner/pill only; default layout comes from resolved theme.
- showDialog/showToast return a handle synchronously; validation/unsupported capability/JS admission errors throw before native invocation. Native rejection rejects both handle promises. For a never-shown but accepted hidden event, shown rejects ERR_NOT_SHOWN and result/hidden resolves with terminal result. Failed events reject terminal promises; valid known error code preserved. Events with stale instance ID/sequence are ignored. Malformed recognizable terminal events reject with ERR_NATIVE_PROTOCOL; unidentified malformed events cannot be routed.
- Native wire protocol: showDialogV2(json), showToastV2(json) return admission acknowledgement, not presentation. JSON envelope exactly schemaVersion,kind,id,instanceId,options,theme; max 256 KiB UTF-8. Native must parse/validate and then emit onDialogEvent/onToastEvent. Positive increasing sequence starts at 1; shown after first presentation boundary; hidden after native cleanup and focus restore; dialog hidden includes result, toast hidden requires reason. No prompt values in logs.
- dismissDialogV2(id, instanceId|null), dismissToastV2(id, instanceId|null), updateToastV2(id, instanceId|null, patchJSON), dismissAllDialogsV2(), dismissAllToastsV2(). Null instance means current logical ID; exact handle commands never target a later generation. Terminal handle dismissal is a no-op; stale update rejects ERR_HOST_UNAVAILABLE. When v2 dialog capability is active, dismissAllDialogsV2 must atomically cover both legacy and custom lanes. Future native implementation must honor this.
- A toast update is an in-place validated patch of title/message/duration/icon/haptic/testID/accessibilityLabel only. New duration resets its timer from update when visible; omitted duration preserves remaining time. Layout/theme/identity/lifecycle immutable per instance. To change them replace with a new request. Same logical ID show replaces, never implicitly updates. New instance ID always generated.
- Duration 0 persistent; default 5s; finite range 0–60s (out-of-range rejected, never silently clamped). Queue bounds: dialog 16 pending, toast 8 pending, toast TTL 5s pending, resume max age 5min, JS max 64 in-flight per kind per runtime. Native enforcement pending Parts 03/06.
- Role overrides legacy style semantics; style warning is appearance with default role; cancel bypasses validation unless explicitly set. Loading/disabled are static request flags, no updateDialog/async action API; terminal result only after valid action. No automatic validation action. UTF-16 maxLength, surrogate-safe truncation of initial value; native editing/IME enforcement pending.
- Public subscriptions deliver events for requests owned by this JS runtime, are idempotently removable, use one transport listener per kind and isolate consumer callback failures. Native must guarantee terminal event for accepted request; no JS timer invents terminal results. Runtime destruction cleanup belongs to Parts 03/06.
- Native descriptor boundary currently validates envelope/version/identity/size/safe JSON shape, not all nested renderer tokens. JS normalizer validates nested token types; native typed token conversion and defense-in-depth validation must precede rendering. Native asset/font resolution deferred to renderers; do not claim runtime support.

Part 03 internal integration-only methods coordinatorProbeShow(json), coordinatorProbeDismiss(kind,id,instanceId|null), coordinatorProbeDismissAll(kind), coordinatorProbeUpdateToast(id,instanceId|null,patchJSON) and onCoordinatorProbeEvent (includes kind). These deliberately do not implement the public production v2 native methods; getCapabilities flags remain false. Probe update subset title/message/duration only, fixed placeholder controls, default dismiss lifecycle, no resume. Remove or isolate probe bridge before release review.

Part 04: public native dialog methods/events now wired to CustomDialogV2; dialog capability flags true for candidate binary, toast/resume false. Cross-path legacy/custom dialog overlap rejects ERR_DIALOG_ACTIVE; dismissAllDialogsV2 drains both. Probe event omits result/prompt values. Shown follows entrance animation completion with generation guard. Native admission checks critical fields and uses defensive bounded styling. Actual build/device evidence remains required.

Part 05: public native showToastV2/dismissToastV2/dismissAllToastsV2/updateToastV2/onToastEvent now implemented; candidate dialog/toast capability flags true, resume false. Full supported toast patch updates same instance; haptic plays at first shown, explicit visible haptic patch may play, rehost never replays. Internal probe bridge retained for integration only. Actual modern app/device compatibility remains unverified.

Part 06: lifecycleResume candidate flag true, same owner only. Resume retains current bounded input/descriptor in process; shown emitted once, resumed separately. Dismiss while suspended settles terminal; expired after 300s, no cross-owner recreation or process-death restore. No automatic keyboard reopening. Concurrent handle.dismiss calls share acknowledgement; rejected command may retry. Device gates remain open.
