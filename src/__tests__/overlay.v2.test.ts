import { OverlayClient } from "../v2/overlay";
import { noCapabilities } from "../v2/transport.types";
import { readNativeCapabilities, eventMode, subscribeNative } from "../v2/transport.native";
import type { ThemeKind } from "../v2/theme.types";
import type { OverlayEvent } from "../v2/api.types";
const caps={...noCapabilities(true),apiVersion:2,schemaVersion:2,dialogHandles:true,dialogTheming:true,dialogEvents:true,toastBanner:true,toastEvents:true,lifecycleResume:true};
function harness(capabilities=caps) {
  const callbacks=new Map<ThemeKind,(event:unknown)=>void>();
  const remove=jest.fn();
  const invoke=jest.fn((..._args:unknown[])=>Promise.resolve());
  const listen=jest.fn((kind:ThemeKind,cb:(event:unknown)=>void)=>{
    callbacks.set(kind,cb);
    return {remove:()=>{remove();callbacks.delete(kind);}};
  });
  const client=new OverlayClient({capabilities:()=>capabilities,invoke,listen});
  const emit=(kind:ThemeKind,handle:{id:string;instanceId:string},patch:Partial<OverlayEvent>)=>callbacks.get(kind)?.({id:handle.id,instanceId:handle.instanceId,...patch});
  return {client,invoke,listen,remove,emit};
}
describe("v2 capabilities",()=>{
  it("reports missing/old/mismatched binaries conservatively",()=>{
    expect(readNativeCapabilities(null)).toEqual(noCapabilities());
    expect(readNativeCapabilities({toastAsync:()=>{}})).toEqual(noCapabilities(true));
    expect(readNativeCapabilities({getCapabilities:()=>({...caps,schemaVersion:3})}).dialogHandles).toBe(false);
    expect(readNativeCapabilities({getCapabilities:()=>caps}).toastBanner).toBe(false);
    const mock=()=>{};
    expect(readNativeCapabilities({getCapabilities:()=>caps,addListener:mock,showDialogV2:mock,dismissDialogV2:mock,dismissAllDialogsV2:mock}).dialogTheming).toBe(true);
  });
  it("does not invoke unsupported features",()=>{
    const h=harness(noCapabilities(true));
    expect(()=>h.client.showToast({title:"Test"})).toThrow("does not support");
    expect(h.invoke).not.toHaveBeenCalled();
    expect(h.listen).not.toHaveBeenCalled();
  });
});
describe("v2 handle/event transport",()=>{
  it("subscribes before native invocation, only resolves shown on event, and settles dialog once",async()=>{
    const h=harness();
    const listener=jest.fn();
    const subscription=h.client.listen("dialog",listener);
    const handle=h.client.showDialog({title:"Test",actions:[{id:"ok",title:"OK"}]});
    const shown=jest.fn();void handle.shown.then(shown);
    await Promise.resolve();expect(shown).not.toHaveBeenCalled();
    expect(h.listen).toHaveBeenCalledTimes(1);
    expect(h.invoke).toHaveBeenCalledWith("showDialogV2",expect.any(String));
    h.emit("dialog",handle,{state:"shown",sequence:1});await handle.shown;
    h.emit("dialog",handle,{state:"shown",sequence:2});
    h.emit("dialog",handle,{state:"hidden",sequence:3,result:{status:"action",actionId:"ok",values:{}}});
    h.emit("dialog",handle,{state:"hidden",sequence:4,result:{status:"dismissed",reason:"back"}});
    await expect(handle.result).resolves.toEqual({status:"action",actionId:"ok",values:{}});
    expect(listener).toHaveBeenCalledTimes(2);
    subscription.remove();subscription.remove();expect(h.remove).toHaveBeenCalledTimes(1);
  });
  it("targets exact generations and cancels never-shown toast",async()=>{
    const h=harness();
    const a=h.client.showToast({title:"One",id:"same"});
    const b=h.client.showToast({title:"Two",id:"same"});
    expect(a.instanceId).not.toBe(b.instanceId);
    await a.dismiss();
    expect(h.invoke).toHaveBeenCalledWith("dismissToastV2","same",a.instanceId);
    h.emit("toast",a,{state:"hidden",sequence:1,reason:"replaced"});
    await expect(a.shown).rejects.toMatchObject({code:"ERR_NOT_SHOWN"});
    await expect(a.hidden).resolves.toMatchObject({reason:"replaced"});
    await a.dismiss();await expect(a.update({title:"stale"})).rejects.toMatchObject({code:"ERR_HOST_UNAVAILABLE"});
    await b.update({duration:0});expect(h.invoke).toHaveBeenCalledWith("updateToastV2","same",b.instanceId,'{"duration":0}');
    await h.client.dismiss("toast","same");expect(h.invoke).toHaveBeenCalledWith("dismissToastV2","same",null);
    h.emit("toast",b,{state:"shown",sequence:1});
    h.emit("toast",b,{state:"hidden",sequence:2,reason:"programmatic"});
    await b.shown;await b.hidden;expect(h.remove).toHaveBeenCalledTimes(1);
  });
  it("rejects both handle promises on native admission failure and releases subscription",async()=>{
    const h=harness();h.invoke.mockRejectedValueOnce(Object.assign(new Error("queue"),{code:"ERR_QUEUE_FULL"}));
    const handle=h.client.showToast({title:"Test"});
    await expect(handle.shown).rejects.toMatchObject({code:"ERR_QUEUE_FULL"});
    await expect(handle.hidden).rejects.toMatchObject({code:"ERR_QUEUE_FULL"});
    expect(h.remove).toHaveBeenCalledTimes(1);
  });
  it("serializes all supported toast patch fields without changing instance identity",async()=>{
    const h=harness();
    const handle=h.client.showToast({id:"notice",title:"Before",layout:"pill",duration:0});
    h.emit("toast",handle,{state:"shown",sequence:1});
    const patch={title:"After",message:"Updated",duration:4,icon:{type:"none" as const},haptic:"warning" as const,testID:"notice",accessibilityLabel:"Notice"};
    await handle.update(patch);
    expect(h.invoke).toHaveBeenLastCalledWith("updateToastV2","notice",handle.instanceId,JSON.stringify(patch));
    await expect(handle.update({layout:"banner"} as any)).rejects.toMatchObject({code:"ERR_INVALID_OPTIONS"});
    h.emit("toast",handle,{state:"hidden",reason:"swipe",sequence:2});
    await expect(handle.hidden).resolves.toMatchObject({id:"notice",instanceId:handle.instanceId,reason:"swipe"});
  });
  it("accepts alternating suspend/resume only, and preserves shown/terminal identity",async()=>{
    const h=harness(), listener=jest.fn();
    h.client.listen("toast",listener);
    const handle=h.client.showToast({title:"Resume",duration:0,lifecycle:"resume"});
    h.emit("toast",handle,{state:"suspended",sequence:1});
    h.emit("toast",handle,{state:"shown",sequence:2});
    await handle.shown;
    h.emit("toast",handle,{state:"resumed",sequence:3});
    h.emit("toast",handle,{state:"suspended",sequence:4,reason:"lifecycle"});
    h.emit("toast",handle,{state:"suspended",sequence:5});
    h.emit("toast",handle,{state:"resumed",sequence:6});
    h.emit("toast",handle,{state:"shown",sequence:7});
    h.emit("toast",handle,{state:"hidden",sequence:8,reason:"programmatic"});
    await expect(handle.hidden).resolves.toMatchObject({sequence:8});
    expect(listener.mock.calls.map(c=>c[0].state)).toEqual(["shown","suspended","resumed","hidden"]);
  });
  it("dedupes concurrent exact-instance dismiss and retries rejected command",async()=>{
    const h=harness(),handle=h.client.showToast({title:"Test"});
    h.invoke.mockRejectedValueOnce(new Error("busy"));
    await expect(handle.dismiss()).rejects.toThrow("busy");
    await Promise.all([handle.dismiss(),handle.dismiss(),handle.dismiss()]);
    expect(h.invoke.mock.calls.filter(c=>c[0]==="dismissToastV2")).toHaveLength(2);
    h.emit("toast",handle,{state:"hidden",sequence:1,reason:"programmatic"});
    await handle.hidden;
  });
  it("serializes reentrant native delivery before later listener callbacks",async()=>{
    const h=harness(),seen:string[]=[];
    const handle=h.client.showToast({title:"Test"});
    h.client.listen("toast",event=>{
      if(event.state==="shown")h.emit("toast",handle,{state:"hidden",sequence:2,reason:"tap"});
    });
    h.client.listen("toast",event=>seen.push(event.state));
    h.emit("toast",handle,{state:"shown",sequence:1});
    await handle.hidden;
    expect(seen).toEqual(["shown","hidden"]);
  });
  it("reports a malformed identifiable terminal event instead of stranding a promise",async()=>{
    const h=harness();const handle=h.client.showDialog({title:"Test",actions:[{id:"ok",title:"OK"}]});
    h.emit("dialog",handle,{state:"hidden",sequence:1,result:{status:"dismissed",reason:"unknown"} as any});
    await expect(handle.result).rejects.toMatchObject({code:"ERR_NATIVE_PROTOCOL"});
  });
});

describe("Expo legacy bridge compatibility",()=>{
  const fn=()=>{};
  const methods={showDialogV2:fn,dismissDialogV2:fn,dismissAllDialogsV2:fn,showToastV2:fn,dismissToastV2:fn,dismissAllToastsV2:fn,updateToastV2:fn};
  it("reads a native constant without invoking an async bridge function",()=>{
    const getCapabilities=jest.fn(()=>Promise.resolve(caps));
    const native={...methods,burntCapabilities:caps,getCapabilities,addListener:fn};
    expect(readNativeCapabilities(native,"legacy")).toMatchObject({apiVersion:2,schemaVersion:2,dialogHandles:true,toastBanner:true});
    expect(getCapabilities).not.toHaveBeenCalled();
    expect(readNativeCapabilities({...native,burntCapabilities:{...caps,schemaVersion:3}},"legacy").toastBanner).toBe(false);
    expect(readNativeCapabilities({...native,showToastV2:undefined},"legacy").toastBanner).toBe(false);
  });
  it("uses one legacy emitter for both lanes and never calls proxy stub directly",()=>{
    const native={...methods,addListener:jest.fn(),removeListeners:jest.fn()};
    const remove=jest.fn(),callback=jest.fn(),addListener=jest.fn(()=>({remove}));
    const Constructor=jest.fn(function(){return {addListener};});
    const core={EventEmitter:Constructor as any,NativeModulesProxy:{Burnt:native}};
    expect(eventMode(native,core)).toBe("legacy");
    const a=subscribeNative(native,core,"onDialogEvent",callback);
    const b=subscribeNative(native,core,"onToastEvent",callback);
    expect(Constructor).toHaveBeenCalledTimes(1);
    expect(addListener).toHaveBeenCalledWith("onToastEvent",callback);
    expect(native.addListener).not.toHaveBeenCalled();
    a.remove();a.remove();b.remove();expect(remove).toHaveBeenCalledTimes(2);
  });
  it("uses the native subscription on a modern module",()=>{
    const remove=jest.fn(),native={addListener:jest.fn(()=>({remove}))};
    const core={NativeModule:function(){}};
    expect(eventMode(native,core)).toBe("direct");
    const sub=subscribeNative(native,core,"onToastEvent",fn);
    expect(native.addListener).toHaveBeenCalledWith("onToastEvent",fn);sub.remove();expect(remove).toHaveBeenCalledTimes(1);
  });
  it("does not invent capabilities for async-only or unversioned binaries",()=>{
    expect(readNativeCapabilities({...methods,getCapabilities:()=>Promise.resolve(caps)},"legacy")).toEqual(noCapabilities(true));
    expect(readNativeCapabilities({...methods,burntCapabilities:caps},"unavailable").toastBanner).toBe(false);
  });
});
