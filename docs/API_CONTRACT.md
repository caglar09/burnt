# Public API contract (proposed v2)

Normative target to finalize in Part 02, not existing exports. Contract version and serialized native schema must be agreed before renderer work; no silent breaking change. See [Theme contract](THEME_CONTRACT.md) and [Lifecycle](OVERLAY_LIFECYCLE.md).

## API surfaces
```ts
Burnt.configure(config): Promise<void>
Burnt.registerTheme(kind, id, theme): Promise<void>
Burnt.getCapabilities(): Capabilities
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
Illustrative signatures; validate return type and optional values against legacy consumers. Existing toast(), alert(), dismissAllAlerts() retain original default renderer/return semantics; opt into new renderer explicitly. New events/handles guaranteed only by new APIs. Existing dialog/confirm/prompt delegate to shared core with equivalent defaults and return types. Legacy web exports remain operational; new native-only features report unsupported. No forced migration.

```ts
type Capabilities = {
  nativeAvailable: boolean;
  apiVersion: number | null;
  dialogTheming: boolean;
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
  reason?: DismissReason; code?: string;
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
  layout?: 'native' | 'pill' | 'banner';
  icon?: BurntIcon; haptic?: 'success' | 'warning' | 'error' | 'none';
  testID?: string; accessibilityLabel?: string;
};
```
Validate finite nonnegative duration, cap positive durations by documented policy. Legacy Infinity behavior stays in legacy path; do not reinterpret it. For new API, custom layouts default to finite documented duration, same logical id replaces or updates according to explicit policy. Update may reset timer only by contract; no duplicate shown event on in-place update. A persistent toast may be dismissed any time; no unbounded waiting queue. Promise for shown settles on actual presentation/animation boundary (define in Part 02); if never shown, rejects with documented code. Hidden terminal settles even if request was cancelled before show. Catch internal unobserved promises to avoid unhandled rejection; user-visible promises remain useful. Events ordered per instance and deduped using sequence, not timestamps alone.

## Availability and errors
Module import must not throw when native Burnt is absent or older. Resolve optional module safely and gate features by capability/schema; unsupported APIs fail predictably. Do not fall back to a different renderer silently when semantic contract cannot be honored. Error codes include ERR_NATIVE_UNAVAILABLE, ERR_UNSUPPORTED_CAPABILITY, ERR_INVALID_OPTIONS, ERR_DIALOG_ACTIVE, ERR_HOST_UNAVAILABLE, ERR_QUEUE_FULL. Runtime destruction invalidates handles. Subscription cleanup is idempotent. Do not log prompt values, user messages or localized text by default.
