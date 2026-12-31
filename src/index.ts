// Import the native module. On web, it will be resolved to Burnt.web.ts
// and on native platforms to Burnt.ts
import BurntModule from "./BurntModule";
import { AlertOptions, IconParams, ToastOptions } from "./types";

export function alert({ duration = 5, ...options }: AlertOptions) {
  return BurntModule.alertAsync({ duration, ...options });
}

export function toast({ duration = 5, ...options }: ToastOptions) {
  return BurntModule.toastAsync({ duration, ...options });
}

export function dismissAllAlerts() {
  return BurntModule.dismissAllAlertsAsync();
}

export { dialog, confirm, prompt, dismissAllDialogs } from "./dialog";
export type { DialogOptions, DialogResult, DialogField, DialogAction, ConfirmOptions, PromptOptions, DialogQueuePolicy } from "./dialog.types";

// Versioned opt-in API; legacy toast/alert paths are unchanged.
export { configure, registerTheme, resolveTheme } from "./v2/theme";
export { getCapabilities, showDialog, showToast, dismissDialog, dismissToast, dismissAllToasts, updateToast, addDialogListener, addToastListener } from "./v2/overlay";
export { BurntError } from "./v2/errors";
export type { BurntErrorCode } from "./v2/errors";
export { SCHEMA_VERSION, OVERLAY_LIMITS } from "./v2/api.types";
export type { OverlayElementTestIDs, DialogElementTestIDs, FieldElementTestIDs, ActionElementTestIDs, ConfirmElementTestIDs, PromptElementTestIDs, Capabilities, DialogOptionsV2, ToastOptionsV2, ConfirmOptionsV2, PromptOptionsV2, BurntAction, BurntField, ToastPatch, DialogHandle, ToastHandle, OverlayEvent, OverlayDialogResult, DismissReason, Subscription, OverlayEnvelope } from "./v2/api.types";
export type { BurntConfig, BurntDialogTheme, BurntToastTheme, ThemeKind, ThemeSelection, ThemeByKind, BurntIcon, AssetIcon, BurntFont, BurntTextStyle, ActionAppearance, DeepPartial, DeepReadonly, Insets, Width } from "./v2/theme.types";
