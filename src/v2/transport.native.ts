import { optionalNativeModule, callNative } from "../nativeModule";
import { BurntError } from "./errors";
import { SCHEMA_VERSION } from "./api.types";
import { noCapabilities } from "./transport.types";
import type { OverlayTransport } from "./transport.types";
import type { Capabilities, Subscription } from "./api.types";
import type { ThemeKind } from "./theme.types";

type Native = Record<string,unknown>;
type Emitter = {addListener(name:string,callback:(value:unknown)=>void):Subscription};
type EmitterConstructor = new (native:Native)=>Emitter;
type Core={NativeEventEmitter?:EmitterConstructor};
type Mode="react-native"|"unavailable";
function core():Core {try{return require("react-native");}catch{return {};}}
export function eventMode(native:Native|null,c:Core):Mode {
  return native&&typeof native.addListener==="function"&&typeof native.removeListeners==="function"&&typeof c.NativeEventEmitter==="function"?"react-native":"unavailable";
}
function descriptor(native:Native):{data:Partial<Capabilities>|null;source:string} {
  try {
    let value=native.burntCapabilities;
    if(value==null&&typeof native.getConstants==="function")value=(native.getConstants.call(native) as {burntCapabilities?:unknown}|null)?.burntCapabilities;
    if(value && typeof value==="object")return {data:value as Partial<Capabilities>,source:"native constant"};
    if(typeof native.getCapabilities!=="function")return {data:null,source:"missing getCapabilities"};
    const result=native.getCapabilities.call(native);
    if(result && typeof result==="object" && typeof (result as {then?:unknown}).then==="function"){
      void Promise.resolve(result).catch(()=>{});
      return {data:null,source:"async bridge — native constant missing"};
    }
    return {data:result && typeof result==="object"?result as Partial<Capabilities>:null,source:"native function"};
  }catch{return {data:null,source:"native capability read failed"};}
}
export function readNativeCapabilities(native:Native|null,mode:Mode=eventMode(native,core())):Capabilities {
  const base=noCapabilities(!!native);
  if(!native)return base;
  const {data}=descriptor(native);
  if(!data)return base;
  const version=(n:unknown)=>typeof n==="number"&&Number.isSafeInteger(n)&&n>0?n:null;
  base.apiVersion=version(data.apiVersion);
  base.schemaVersion=version(data.schemaVersion);
  if(base.schemaVersion!==SCHEMA_VERSION||base.apiVersion!==2)return base;
  const has=(...names:string[])=>names.every(name=>{try{return typeof native[name]==="function";}catch{return false;}});
  base.dialogEvents=data.dialogEvents===true&&mode!=="unavailable";
  base.toastEvents=data.toastEvents===true&&mode!=="unavailable";
  base.dialogHandles=data.dialogHandles===true&&base.dialogEvents&&has("showDialogV2","dismissDialogV2","dismissAllDialogsV2");
  base.dialogTheming=data.dialogTheming===true&&base.dialogHandles;
  base.toastBanner=data.toastBanner===true&&base.toastEvents&&has("showToastV2","dismissToastV2","dismissAllToastsV2","updateToastV2");
  base.lifecycleResume=data.lifecycleResume===true&&(base.dialogHandles||base.toastBanner);
  return base;
}
let emitterOwner:Native|null=null;
let emitter:Emitter|null=null;
export function subscribeNative(native:Native,c:Core,name:string,listener:(value:unknown)=>void):Subscription {
  if(eventMode(native,c)!=="react-native"||!c.NativeEventEmitter)throw new BurntError("ERR_NATIVE_PROTOCOL","Native event subscription is unavailable.");
  if(emitterOwner!==native||!emitter){emitter=new c.NativeEventEmitter(native);emitterOwner=native;}
  const subscription=emitter.addListener(name,listener);
  if(!subscription||typeof subscription.remove!=="function")throw new BurntError("ERR_NATIVE_PROTOCOL","Native event subscription is unavailable.");
  let removed=false;return {remove(){if(!removed){removed=true;subscription.remove();}}};
}
function listen(kind:ThemeKind,listener:(value:unknown)=>void):Subscription {
  const native=optionalNativeModule();
  if(!native)throw new BurntError("ERR_NATIVE_UNAVAILABLE","Native module unavailable; rebuild the app with Burnt installed.");
  return subscribeNative(native,core(),kind==="dialog"?"burnt.onDialogEvent":"burnt.onToastEvent",listener);
}
// Internal diagnostic view, not a public SDK API. Only method presence and static metadata.
export function inspectNativeTransport(){
  const native=optionalNativeModule(),mode=eventMode(native,core());
  const methods=["getCapabilities","dialogAsync","showDialogV2","dismissDialogV2","dismissAllDialogsV2","showToastV2","dismissToastV2","dismissAllToastsV2","updateToastV2","addListener"];
  const available:Record<string,boolean>={};
  methods.forEach(name=>{available[name]=typeof native?.[name]==="function";});
  return {source:native?descriptor(native).source:"module not found",eventTransport:mode,methods:available,capabilities:readNativeCapabilities(native,mode)};
}
const transport:OverlayTransport={capabilities:()=>{const native=optionalNativeModule();return readNativeCapabilities(native,eventMode(native,core()));},invoke:(method,...args)=>callNative(method,...args),listen};
export default transport;
