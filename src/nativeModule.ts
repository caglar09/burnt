import { BurntError } from "./v2/errors";

export type NativeMethods = Record<string, unknown>;
export function optionalNativeModule():NativeMethods|null {
  try {
    const rn=require("react-native");
    return rn.NativeModules?.Burnt ?? rn.TurboModuleRegistry?.get("Burnt") ?? null;
  } catch {return null;}
}
export function callNative<T>(method:string,...args:unknown[]):T {
  const native=optionalNativeModule();
  if(!native)throw new BurntError("ERR_NATIVE_UNAVAILABLE","Native module unavailable; rebuild the app with Burnt installed.");
  const fn=native[method];
  if(typeof fn!=="function")throw new BurntError("ERR_UNSUPPORTED_CAPABILITY","Native binary does not support "+method+"; rebuild the app.");
  return fn.apply(native,args) as T;
}
