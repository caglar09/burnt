import type { DialogIcon, DialogQueuePolicy, DialogActionStyle } from "../dialog.types";
import type { BurntIcon, DeepReadonly, ThemeByKind, ThemeKind, ThemeSelection } from "./theme.types";
export const SCHEMA_VERSION = 2 as const;
export const OVERLAY_LIMITS = Object.freeze({dialogPending:16,toastPending:8,toastQueueTtlMs:15000,toastMaxDurationSeconds:60,toastDefaultDurationSeconds:5,maxInFlightPerKind:64,maxResumeAgeMs:300000});
export type Capabilities = {
  nativeAvailable: boolean; apiVersion: number | null; schemaVersion: number | null;
  dialogTheming: boolean; dialogHandles: boolean; toastBanner: boolean;
  toastEvents: boolean; dialogEvents: boolean; lifecycleResume: boolean;
};
export type DismissReason = "backdrop" | "back" | "programmatic" | "replaced" | "lifecycle" | "timeout" | "tap" | "swipe" | "overflow" | "expired" | "hostLost";
export type OverlayDialogResult = {status:"action";actionId:string;values:Record<string,string>} | {status:"dismissed";reason:DismissReason};
export type BurntAction = {
  id:string;title:string;role?:"default"|"cancel"|"destructive";appearance?:string;
  style?:DialogActionStyle|"warning";testID?:string;accessibilityLabel?:string;
  disabled?:boolean;loading?:boolean;validatesFields?:boolean;
};
export type BurntField = {
  id:string;type:"text"|"textarea";value?:string;placeholder?:string;label?:string;required?:boolean;maxLength?:number;
  keyboardType?:"default"|"email-address"|"numeric"|"decimal-pad"|"phone-pad"|"url";
  autoCapitalize?:"none"|"sentences"|"words"|"characters";validationMessage?:string;testID?:string;accessibilityLabel?:string;
};
export type DialogOptionsV2 = ThemeSelection<"dialog"> & {
  id?:string;title?:string|null;message?:string|null;icon?:BurntIcon|DialogIcon;
  actions:BurntAction[];fields?:BurntField[];testID?:string;accessibilityLabel?:string;
  dismissOnBack?:boolean;dismissOnBackdrop?:boolean;lifecycle?:"dismiss"|"resume";queuePolicy?:DialogQueuePolicy;
};
export type ConfirmOptionsV2 = ThemeSelection<"dialog"> & {
  title:string;message?:string;icon?:BurntIcon|DialogIcon;confirmText?:string;cancelText?:string;destructive?:boolean;
  queuePolicy?:DialogQueuePolicy;id?:string;testID?:string;accessibilityLabel?:string;lifecycle?:"dismiss"|"resume";
};
export type PromptOptionsV2 = ConfirmOptionsV2 & {placeholder?:string;value?:string;required?:boolean;maxLength?:number;multiline?:boolean};
export type ToastOptionsV2 = ThemeSelection<"toast"> & {
  id?:string;title:string;message?:string;duration?:number;layout?:"pill"|"banner";
  icon?:BurntIcon;haptic?:"success"|"warning"|"error"|"none";testID?:string;accessibilityLabel?:string;
  lifecycle?:"dismiss"|"resume";
};
export type ToastPatch = Partial<Pick<ToastOptionsV2,"title"|"message"|"duration"|"icon"|"haptic"|"testID"|"accessibilityLabel">>;
export type OverlayEvent = {
  id:string;instanceId:string;sequence:number;state:"shown"|"hidden"|"failed"|"suspended"|"resumed";
  reason?:DismissReason;code?:string;result?:OverlayDialogResult;
};
export type DialogHandle = {id:string;instanceId:string;shown:Promise<void>;result:Promise<OverlayDialogResult>;dismiss():Promise<void>};
export type ToastHandle = {id:string;instanceId:string;shown:Promise<void>;hidden:Promise<OverlayEvent>;update(patch:ToastPatch):Promise<void>;dismiss():Promise<void>};
export type Subscription = {remove():void};
export type OverlayEnvelope<K extends ThemeKind = ThemeKind> = {
  schemaVersion:typeof SCHEMA_VERSION;kind:K;id:string;instanceId:string;
  options:Record<string,unknown>;theme:DeepReadonly<ThemeByKind[K]>;
};
