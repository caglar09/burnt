export type DeepPartial<T> = T extends BurntIcon ? T : T extends readonly unknown[] ? T : T extends object ? {
  [P in keyof T]?: DeepPartial<T[P]>;
} : T;
export type DeepReadonly<T> = T extends object ? { readonly [P in keyof T]: DeepReadonly<T[P]> } : T;
export type ThemeKind = "dialog" | "toast";
export type Insets = number | { top?: number; right?: number; bottom?: number; left?: number };
export type Width = number | "full" | `${number}%`;
export type AssetIcon = { type: "asset"; ios?: string; android?: string; tint?: string; size?: number; mode?: "template" | "original" };
export type BurntIcon = { type: "none" } | { type: "sfSymbol"; name: string; tint?: string; size?: number; fallback?: AssetIcon } | AssetIcon;
export type BurntFont = { ios?: { family: string }; android?: { resource: string }; fallback?: "system" };
export type BurntTextStyle = {
  font?: BurntFont | null; fontSize?: number;
  fontWeight?: "normal" | "bold" | "100" | "200" | "300" | "400" | "500" | "600" | "700" | "800" | "900";
  color?: string; lineHeight?: number; numberOfLines?: number; alignment?: "start" | "center" | "end";
};
export type Surface = { backgroundColor?: string; cornerRadius?: number; padding?: Insets; borderColor?: string | null; borderWidth?: number };
export type Animation = { duration?: number; transition?: "fade" | "scale" | "slide" | "none"; reduceMotion?: "system" | "always" };
export type ActionAppearance = { backgroundColor?: string; borderColor?: string | null; borderWidth?: number; text?: BurntTextStyle };
export type BurntDialogTheme = {
  surface?: Surface & { width?: Width; maxWidth?: Width; maxHeight?: Width };
  backdrop?: { color?: string; opacity?: number };
  layout?: { variant?: "standard" | "watermark" | "leading"; spacing?: number; scrollable?: boolean; alignment?: "start" | "center" | "end" };
  icon?: { descriptor?: BurntIcon | null; placement?: "top" | "watermark" | "leading"; size?: number; opacity?: number; tint?: string };
  header?: { separator?: { visible?: boolean; color?: string; width?: number }; spacing?: number };
  typography?: { title?: BurntTextStyle; message?: BurntTextStyle; action?: BurntTextStyle; field?: BurntTextStyle; placeholder?: BurntTextStyle; error?: BurntTextStyle };
  actions?: { layout?: "auto" | "row" | "column"; gap?: number; minHeight?: number; radius?: number; wrap?: boolean; appearances?: Record<string, ActionAppearance> };
  fields?: Surface & { minHeight?: number; textareaHeight?: number; validationMessage?: string };
  animation?: Animation;
  accessibility?: { label?: string; identifier?: string };
};
export type BurntToastTheme = {
  layout?: { variant?: "pill" | "banner"; position?: "top" | "bottom"; safeAreaOffset?: number; width?: Width; maxWidth?: Width };
  surface?: Surface & { shadow?: { color?: string; opacity?: number; radius?: number; offsetX?: number; offsetY?: number } };
  typography?: { titleStyle?: BurntTextStyle; messageStyle?: BurntTextStyle; maxLines?: number; wrap?: boolean; truncation?: "tail" | "clip" };
  icon?: { descriptor?: BurntIcon | null; size?: number; tint?: string };
  interaction?: { tapToDismiss?: boolean; swipeToDismiss?: boolean; animation?: Animation };
  overlay?: { toastLayer?: "aboveDialog" | "belowDialog" };
};
export type ThemeByKind = { dialog: BurntDialogTheme; toast: BurntToastTheme };
export type ThemeSelection<K extends ThemeKind> = { themeId?: string | null; theme?: DeepPartial<ThemeByKind[K]> };
export type BurntConfig = {
  dialog?: { themeId?: string | null; theme?: DeepPartial<BurntDialogTheme> | null };
  toast?: { themeId?: string | null; theme?: DeepPartial<BurntToastTheme> | null };
};
