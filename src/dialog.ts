import BurntModule from "./BurntModule";
import { showDialog, getCapabilities, dismissAllCustomDialogs } from "./v2/overlay";
import type { DialogOptionsV2, OverlayDialogResult, ConfirmOptionsV2, PromptOptionsV2 } from "./v2/api.types";
import type {
  ConfirmOptions,
  DialogOptions,
  DialogResult,
  PromptOptions,
} from "./dialog.types";

function validate(options: DialogOptions): void {
  if (!options.title?.trim()) throw new Error("[burnt] Dialog title cannot be empty.");
  if (!options.actions?.length) throw new Error("[burnt] Dialog requires at least one action.");
  const actionIds = options.actions.map((action) => action.id);
  if (options.actions.some((action) => !action.id?.trim() || !action.title?.trim()) ||
    new Set(actionIds).size !== actionIds.length) {
    throw new Error("[burnt] Dialog actions require unique non-empty ids and titles.");
  }
  const fields = options.fields ?? [];
  const ids = fields.map((field) => field.id);
  if (fields.some((field) => !field.id?.trim() ||
    (field.maxLength !== undefined && (!Number.isInteger(field.maxLength) || field.maxLength < 1))) ||
    new Set(ids).size !== ids.length) {
    throw new Error("[burnt] Dialog fields require unique ids and a positive integer maxLength.");
  }
}

function usesV2(options: DialogOptions | DialogOptionsV2): boolean {
  const o=options as DialogOptionsV2;
  return o.themeId!==undefined || o.theme!==undefined || o.id!==undefined || o.lifecycle!==undefined ||
    o.testID!==undefined || o.testIDs!==undefined || o.testIDPrefix!==undefined || o.accessibilityLabel!==undefined || typeof o.icon==="object" ||
    ((o.title==null || !o.title.trim()) && typeof o.message==="string" && !!o.message.trim()) ||
    !!o.actions?.some(a=>a.role!==undefined||a.appearance!==undefined||a.style==="warning"||a.disabled!==undefined||a.loading!==undefined||a.validatesFields!==undefined||a.testID!==undefined||a.testIDs!==undefined||a.accessibilityLabel!==undefined) ||
    !!o.fields?.some(f=>f.label!==undefined||f.keyboardType!==undefined||f.autoCapitalize!==undefined||f.validationMessage!==undefined||f.testID!==undefined||f.testIDs!==undefined||f.accessibilityLabel!==undefined);
}
export function dialog(options: DialogOptions): Promise<DialogResult>;
export function dialog(options: DialogOptionsV2): Promise<OverlayDialogResult>;
export function dialog(options: DialogOptions | DialogOptionsV2): Promise<OverlayDialogResult> {
  if(usesV2(options)) {
    try {return showDialog(options as DialogOptionsV2).result;}
    catch(error) {return Promise.reject(error);}
  }
  const legacy = options as DialogOptions;
  validate(legacy);
  return BurntModule.dialogAsync({
    icon: "none",
    dismissOnBackdrop: false,
    dismissOnBack: true,
    queuePolicy: "enqueue",
    ...legacy,
    actions: legacy.actions.map((action) => ({ style: "default", ...action })),
    fields: (legacy.fields ?? []).map((field) => ({
      value: "",
      required: false,
      ...field,
    })),
  });
}

export function dismissAllDialogs(): Promise<void> {
  const capabilities=getCapabilities();
  if(capabilities.dialogHandles && capabilities.dialogTheming) return dismissAllCustomDialogs();
  return BurntModule.dismissAllDialogsAsync();
}

function v2Selection(options: ConfirmOptions | ConfirmOptionsV2) {
  const {themeId,theme,id,testID,testIDPrefix,accessibilityLabel,lifecycle}=options as ConfirmOptionsV2;
  const {confirmButton,cancelButton,input,inputError,...elementIDs}=(options as PromptOptionsV2).testIDs??{};

  return {
    ...(themeId!==undefined?{themeId}:{}),...(theme!==undefined?{theme}:{}),
    ...(id!==undefined?{id}:{}),...(testID!==undefined?{testID}:{}),
    ...(testIDPrefix!==undefined?{testIDPrefix}:{}),...(Object.keys(elementIDs).length?{testIDs:elementIDs}:{}),...(accessibilityLabel!==undefined?{accessibilityLabel}:{}),...(lifecycle!==undefined?{lifecycle}:{}),
  };
}

export async function confirm(options: ConfirmOptions | ConfirmOptionsV2): Promise<boolean> {
  const result = await dialog({
    title: options.title,
    message: options.message,
    icon: options.icon ?? (options.destructive ? "warning" : "info"),
    queuePolicy: options.queuePolicy,
    ...v2Selection(options),
    actions: [
      { id: "cancel", title: options.cancelText ?? "Cancel", style: "cancel", testID:(options as ConfirmOptionsV2).testIDs?.cancelButton },
      {
        id: "confirm",
        title: options.confirmText ?? "OK", testID:(options as ConfirmOptionsV2).testIDs?.confirmButton,
        style: options.destructive ? "destructive" : "default",
      },
    ],
  });
  return result.status === "action" && result.actionId === "confirm";
}

export async function prompt(options: PromptOptions | PromptOptionsV2): Promise<string | null> {
  const result = await dialog({
    title: options.title,
    message: options.message,
    icon: options.icon ?? "none",
    queuePolicy: options.queuePolicy,
    ...v2Selection(options),
    fields: [{
      id: "value",
      type: options.multiline ? "textarea" : "text",
      placeholder: options.placeholder,
      value: options.value ?? "",
      required: options.required,
      maxLength: options.maxLength,
      testID:(options as PromptOptionsV2).testIDs?.input,
      ...((options as PromptOptionsV2).testIDs?.inputError?{testIDs:{error:(options as PromptOptionsV2).testIDs?.inputError}}:{}),
    }],
    actions: [
      { id: "cancel", title: options.cancelText ?? "Cancel", style: "cancel", testID:(options as ConfirmOptionsV2).testIDs?.cancelButton },
      { id: "confirm", title: options.confirmText ?? "OK", testID:(options as ConfirmOptionsV2).testIDs?.confirmButton,
        style: options.destructive ? "destructive" : "default" },
    ],
  });
  return result.status === "action" && result.actionId === "confirm"
    ? result.values.value ?? ""
    : null;
}
