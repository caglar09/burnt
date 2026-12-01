import { optionalNativeModule, callNative } from "../nativeModule";
import { BurntError } from "./errors";
import { SCHEMA_VERSION } from "./api.types";
import { noCapabilities } from "./transport.types";
import type { OverlayTransport } from "./transport.types";
import type { Capabilities, Subscription } from "./api.types";
import type { ThemeKind } from "./theme.types";

export function readNativeCapabilities(native: Record<string,unknown> | null): Capabilities {
  const base = noCapabilities(!!native);
  if (!native || typeof native.getCapabilities !== "function") return base;
  try {
    const data = native.getCapabilities.call(native) as Partial<Capabilities> | null;
    if (!data || typeof data !== "object") return base;
    const version = (n: unknown) => typeof n === "number" && Number.isSafeInteger(n) && n > 0 ? n : null;
    base.apiVersion = version(data.apiVersion);
    base.schemaVersion = version(data.schemaVersion);
    if (base.schemaVersion !== SCHEMA_VERSION || base.apiVersion !== 2) return base;
    const has = (...names:string[]) => names.every(name=>typeof native[name]==="function");
    base.dialogEvents = data.dialogEvents===true && has("addListener");
    base.toastEvents = data.toastEvents===true && has("addListener");
    base.dialogHandles = data.dialogHandles===true && base.dialogEvents && has("showDialogV2","dismissDialogV2","dismissAllDialogsV2");
    base.dialogTheming = data.dialogTheming===true && base.dialogHandles;
    base.toastBanner = data.toastBanner===true && base.toastEvents && has("showToastV2","dismissToastV2","dismissAllToastsV2","updateToastV2");
    base.lifecycleResume = data.lifecycleResume===true && (base.dialogHandles || base.toastBanner);
    return base;
  } catch { return base; }
}
function listen(kind: ThemeKind, listener: (value: unknown)=>void): Subscription {
  const sub = callNative<Subscription>("addListener",kind==="dialog"?"onDialogEvent":"onToastEvent",listener);
  if (!sub || typeof sub.remove !== "function") throw new BurntError("ERR_NATIVE_PROTOCOL","Native event subscription is unavailable.");
  let removed = false;
  return {remove(){if (!removed) {removed=true;sub.remove();}}};
}
const transport: OverlayTransport = {capabilities:()=>readNativeCapabilities(optionalNativeModule()),invoke:(method,...args)=>callNative(method,...args),listen};
export default transport;
