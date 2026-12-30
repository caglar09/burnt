import nativeTransport from "./transport";
import type { OverlayTransport } from "./transport.types";
import { BurntError, invalid } from "./errors";
import type { BurntErrorCode } from "./errors";
import { identifier, plain } from "./validation";
import { normalizeDialog, normalizeToast, normalizeToastPatch } from "./descriptor";
import { OVERLAY_LIMITS } from "./api.types";
import type { Capabilities, DialogOptionsV2, DialogHandle, ToastOptionsV2, ToastHandle, ToastPatch, OverlayDialogResult, OverlayEvent, DismissReason, Subscription, OverlayEnvelope } from "./api.types";
import type { ThemeKind } from "./theme.types";

type Deferred<T> = {promise:Promise<T>;resolve(value:T):void;reject(error:unknown):void};
function deferred<T>(): Deferred<T> {
  let resolve!: (value:T)=>void, reject!: (error:unknown)=>void;
  const promise = new Promise<T>((r,j)=>{resolve=r;reject=j;});
  // Avoid unhandled rejection for callers who only await the other handle promise.
  void promise.catch(()=>{});
  return {promise,resolve,reject};
}
type Entry = {kind:ThemeKind;id:string;instanceId:string;last:number;visible:boolean;suspended:boolean;terminal:boolean;dismissInFlight?:Promise<void>;shown:Deferred<void>;result:Deferred<OverlayDialogResult>;hidden:Deferred<OverlayEvent>};
type Lane = {entries:Map<string,Entry>;listeners:Set<(event:OverlayEvent)=>void>;subscription?:Subscription;epoch:number};
const lane = (): Lane => ({entries:new Map(),listeners:new Set(),epoch:0});
const reasons = ["backdrop","back","programmatic","replaced","lifecycle","timeout","tap","swipe","overflow","expired","hostLost"];
const states = ["shown","hidden","failed","suspended","resumed"];
const errorCodes: readonly BurntErrorCode[] = ["ERR_NATIVE_UNAVAILABLE","ERR_UNSUPPORTED_CAPABILITY","ERR_INVALID_OPTIONS","ERR_UNKNOWN_THEME","ERR_THEME_REGISTRY_FULL","ERR_DIALOG_ACTIVE","ERR_HOST_UNAVAILABLE","ERR_QUEUE_FULL","ERR_NOT_SHOWN","ERR_NATIVE_PROTOCOL"];
function parseEvent(raw: unknown): OverlayEvent | null {
  try {
    const v = plain(raw,"event");
    identifier(v.id,"event.id");identifier(v.instanceId,"event.instanceId");
    if (typeof v.sequence !== "number" || !Number.isSafeInteger(v.sequence) || v.sequence<1 || !states.includes(v.state as string)) return null;
    if (v.reason!==undefined && !reasons.includes(v.reason as string)) return null;
    if (v.code!==undefined && (typeof v.code!=="string" || !/^ERR_[A-Z_]{1,64}$/.test(v.code))) return null;
    const event = {id:v.id,instanceId:v.instanceId,sequence:v.sequence,state:v.state,reason:v.reason,code:v.code} as OverlayEvent;
    if (v.result!==undefined) {
      const result = plain(v.result,"event.result");
      if (result.status==="action") {
        identifier(result.actionId,"event.result.actionId");
        const values = plain(result.values,"event.result.values");
        for (const [key,value] of Object.entries(values)) {
          identifier(key,"event.result.values");
          if (typeof value!=="string") return null;
        }
        event.result = {status:"action",actionId:result.actionId as string,values:{...values} as Record<string,string>};
      } else if (result.status==="dismissed" && reasons.includes(result.reason as string)) {
        event.result = {status:"dismissed",reason:result.reason as DismissReason};
      } else return null;
    }
    if (event.result) {if(event.result.status==="action") Object.freeze(event.result.values);Object.freeze(event.result);}
    return Object.freeze(event);
  } catch {return null;}
}
function serialize(value: unknown): string {
  const json = JSON.stringify(value);
  if(typeof json!=="string") invalid("payload");
  let bytes = 0;
  for (let i=0;i<json.length;i++) {
    const c=json.charCodeAt(i);
    if (c<128) bytes++;
    else if (c<2048) bytes+=2;
    else if (c>=0xD800 && c<=0xDBFF && i+1<json.length && json.charCodeAt(i+1)>=0xDC00 && json.charCodeAt(i+1)<=0xDFFF) {bytes+=4;i++;}
    else bytes+=3;
  }
  if (bytes>262144) invalid("payload.size");
  return json;
}
const protocolError = () => new BurntError("ERR_NATIVE_PROTOCOL","Invalid native overlay event.");
const notShown = () => new BurntError("ERR_NOT_SHOWN","Overlay ended before presentation.");
const unavailable = () => new BurntError("ERR_HOST_UNAVAILABLE","Overlay instance is no longer active.");

export class OverlayClient {
  private lanes: Record<ThemeKind,Lane> = {dialog:lane(),toast:lane()};
  private serial = 0;
  private eventQueue:Array<{kind:ThemeKind;raw:unknown;epoch:number}>=[];
  private delivering=false;
  private prefix = "b-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
  constructor(private readonly transport: OverlayTransport) {}
  getCapabilities(): Capabilities { return this.transport.capabilities(); }

  private require(kind: ThemeKind, eventsOnly=false, resume=false) {
    const c=this.getCapabilities();
    if (!c.nativeAvailable) throw new BurntError("ERR_NATIVE_UNAVAILABLE","Custom overlays require a native Burnt build.");
    const supported = kind==="dialog" ? (eventsOnly?c.dialogEvents:c.dialogHandles&&c.dialogTheming) : (eventsOnly?c.toastEvents:c.toastBanner);
    if (!supported || (resume&&!c.lifecycleResume)) throw new BurntError("ERR_UNSUPPORTED_CAPABILITY","Native binary does not support this custom overlay capability.");
  }
  private ensure(kind:ThemeKind) {
    const lane=this.lanes[kind];
    if (!lane.subscription) {
      const epoch=++lane.epoch;
      lane.subscription=this.transport.listen(kind,raw=>this.enqueueEvent(kind,raw,epoch));
    }
  }
  private cleanup(kind:ThemeKind) {
    const lane=this.lanes[kind];
    if (!lane.entries.size&&!lane.listeners.size&&lane.subscription) {
      const sub=lane.subscription;lane.subscription=undefined;lane.epoch++;
      try {sub.remove();} catch {/* no consumer payload logging */}
    }
  }
  private terminate(e:Entry,error?:unknown) {
    if(e.terminal) return;
    e.terminal=true;
    this.lanes[e.kind].entries.delete(e.instanceId);
    if (!e.visible) e.shown.reject(error??notShown());
    if(error!==undefined) {e.result.reject(error);e.hidden.reject(error);}
    this.cleanup(e.kind);
  }
  private enqueueEvent(kind:ThemeKind,raw:unknown,epoch:number) {
    if(this.lanes[kind].epoch!==epoch) return;
    this.eventQueue.push({kind,raw,epoch});
    if(this.delivering)return;
    this.delivering=true;
    try {
      while(this.eventQueue.length){
        const next=this.eventQueue.shift()!;
        if(this.lanes[next.kind].epoch===next.epoch)this.onEvent(next.kind,next.raw);
      }
    } finally {this.delivering=false;}
  }
  private onEvent(kind:ThemeKind,raw:unknown) {
    const event=parseEvent(raw);
    if(!event) {
      // A recognizable but malformed terminal event must not strand its handle.
      try {
        const value=plain(raw,"event");
        const e=this.lanes[kind].entries.get(value.instanceId as string);
        if(e&&e.id===value.id&&(value.state==="hidden"||value.state==="failed")&&typeof value.sequence==="number"&&Number.isSafeInteger(value.sequence)&&value.sequence>e.last) this.terminate(e,protocolError());
      } catch {/* unidentifiable event */}
      return;
    }
    const lane=this.lanes[kind],e=lane.entries.get(event.instanceId);
    if(!e||e.id!==event.id||event.sequence<=e.last||e.terminal) return;
    if(event.state==="shown"&&e.visible) return;
    if(event.state==="suspended"&&(!e.visible||e.suspended)) return;
    if(event.state==="resumed"&&(!e.visible||!e.suspended)) return;
    e.last=event.sequence;
    if(event.state==="shown") {e.visible=true;e.shown.resolve(undefined);}
    else if(event.state==="suspended") e.suspended=true;
    else if(event.state==="resumed") e.suspended=false;
    else if(event.state==="failed") {
      this.terminate(e,new BurntError(errorCodes.includes(event.code as BurntErrorCode)?event.code as BurntErrorCode:"ERR_NATIVE_PROTOCOL","Native overlay reported failure."));
    } else if(event.state==="hidden") {
      if(kind==="dialog"&&!event.result) this.terminate(e,protocolError());
      else if(kind==="toast"&&!event.reason) this.terminate(e,protocolError());
      else {
        if(kind==="dialog") e.result.resolve(event.result!);
        else e.hidden.resolve(event);
        this.terminate(e);
      }
    }
    // Snapshot listeners after state transition. A consumer callback cannot block others.
    for(const listener of Array.from(lane.listeners)) {try {listener(event);}catch {/* isolate consumer callback */}}
  }
  private start(kind:ThemeKind,build:(instanceId:string)=>OverlayEnvelope): Entry {
    const instanceId=this.prefix+"-"+(++this.serial).toString(36);
    const payload=build(instanceId);
    this.require(kind,false,payload.options.lifecycle==="resume");
    const json=serialize(payload);
    const lane=this.lanes[kind];
    if(lane.entries.size>=OVERLAY_LIMITS.maxInFlightPerKind) throw new BurntError("ERR_QUEUE_FULL","JS overlay request limit reached.");
    this.ensure(kind);
    const e:Entry={kind,id:payload.id,instanceId,last:0,visible:false,suspended:false,terminal:false,shown:deferred<void>(),result:deferred<OverlayDialogResult>(),hidden:deferred<OverlayEvent>()};
    lane.entries.set(instanceId,e);
    try {
      const ack=this.transport.invoke(kind==="dialog"?"showDialogV2":"showToastV2",json);
      // Ack means accepted, never shown; terminal event is authoritative.
      void Promise.resolve(ack).catch(error=>this.terminate(e,error??protocolError()));
    } catch(error) {this.terminate(e,error??protocolError());}
    return e;
  }
  private async dismissInstance(e:Entry) {
    if(e.terminal) return;
    if(!e.dismissInFlight) {
      // Keep accepted dismiss acknowledgement until terminal event; retry only on rejection.
      const operation=Promise.resolve().then(()=>this.transport.invoke(e.kind==="dialog"?"dismissDialogV2":"dismissToastV2",e.id,e.instanceId)).then(()=>{});
      e.dismissInFlight=operation;
      void operation.catch(()=>{if(e.dismissInFlight===operation)e.dismissInFlight=undefined;});
    }
    await e.dismissInFlight;
  }
  showDialog(options:DialogOptionsV2):DialogHandle {
    const e=this.start("dialog",id=>normalizeDialog(options,id,id));
    return Object.freeze({id:e.id,instanceId:e.instanceId,shown:e.shown.promise,result:e.result.promise,dismiss:()=>this.dismissInstance(e)});
  }
  showToast(options:ToastOptionsV2):ToastHandle {
    const e=this.start("toast",id=>normalizeToast(options,id,id));
    return Object.freeze({id:e.id,instanceId:e.instanceId,shown:e.shown.promise,hidden:e.hidden.promise,dismiss:()=>this.dismissInstance(e),update:async(patch:ToastPatch)=>{
      if(e.terminal) throw unavailable();
      await this.transport.invoke("updateToastV2",e.id,e.instanceId,serialize(normalizeToastPatch(patch)));
    }});
  }
  async dismiss(kind:ThemeKind,id:string) {
    identifier(id,"id");this.require(kind);
    await this.transport.invoke(kind==="dialog"?"dismissDialogV2":"dismissToastV2",id,null);
  }
  async dismissAll(kind:ThemeKind) {
    this.require(kind);
    await this.transport.invoke(kind==="dialog"?"dismissAllDialogsV2":"dismissAllToastsV2");
  }
  async updateToast(id:string,patch:ToastPatch) {
    identifier(id,"id");const json=serialize(normalizeToastPatch(patch));this.require("toast");
    await this.transport.invoke("updateToastV2",id,null,json);
  }
  listen(kind:ThemeKind,listener:(event:OverlayEvent)=>void):Subscription {
    if(typeof listener!=="function") invalid("listener");
    this.require(kind,true);this.ensure(kind);
    const lane=this.lanes[kind];
    // Unique wrapper makes duplicate registrations independently removable.
    const wrapped=(event:OverlayEvent)=>listener(event);lane.listeners.add(wrapped);
    let removed=false;
    return {remove:()=>{if(!removed){removed=true;lane.listeners.delete(wrapped);this.cleanup(kind);}}};
  }
}
const client=new OverlayClient(nativeTransport);
export const getCapabilities=()=>client.getCapabilities();
export const showDialog=(options:DialogOptionsV2)=>client.showDialog(options);
export const showToast=(options:ToastOptionsV2)=>client.showToast(options);
export const dismissDialog=(id:string)=>client.dismiss("dialog",id);
export const dismissToast=(id:string)=>client.dismiss("toast",id);
export const dismissAllToasts=()=>client.dismissAll("toast");
export const dismissAllCustomDialogs=()=>client.dismissAll("dialog");
export const updateToast=(id:string,patch:ToastPatch)=>client.updateToast(id,patch);
export const addDialogListener=(listener:(event:OverlayEvent)=>void)=>client.listen("dialog",listener);
export const addToastListener=(listener:(event:OverlayEvent)=>void)=>client.listen("toast",listener);
