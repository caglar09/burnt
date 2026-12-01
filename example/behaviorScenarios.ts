import type {Capabilities, DialogOptionsV2, ToastOptionsV2, OverlayEvent, DialogHandle, ToastHandle, OverlayDialogResult} from "burnt";

export const categories=[
  {id:"overlay",number:"01",title:"Overlay & Z-Index",subtitle:"Root, RN Modal and native window ordering"},
  {id:"keyboard",number:"02",title:"Keyboard & Focus",subtitle:"Input focus and keyboard preservation"},
  {id:"queue",number:"03",title:"Queue Management",subtitle:"FIFO, replace, reject and queue limits"},
  {id:"lifecycle",number:"04",title:"App Lifecycle",subtitle:"Background dismissal and same-host resume"},
  {id:"touch",number:"05",title:"Touch & Gestures",subtitle:"Tap, swipe and outside touch passthrough"},
  {id:"update",number:"06",title:"Update & Dismiss",subtitle:"Exact-instance handles and persistent toasts"},
  {id:"stress",number:"07",title:"Stress & Race Conditions",subtitle:"Rapid replacement, drain and blocked JS"},
  {id:"diagnostics",number:"08",title:"Diagnostics",subtitle:"Native connection, events and test report"},
] as const;
export type Category=typeof categories[number]["id"];
export type Host="root"|"modal"|"nested";
type Capability=keyof Pick<Capabilities,"dialogHandles"|"dialogTheming"|"dialogEvents"|"toastBanner"|"toastEvents"|"lifecycleResume">;
type Scenario={id:string;category:Exclude<Category,"diagnostics">;title:string;purpose:string;expected:string;instructions:string;requires:readonly Capability[];manual?:boolean;host?:Host;keyboard?:boolean;counter?:boolean;timeout?:number};
const dialog=["dialogHandles","dialogTheming","dialogEvents"] as const;
const toast=["toastBanner","toastEvents"] as const;
const both=[...dialog,...toast] as const;
export const scenarios=[
  {id:"above",category:"overlay",title:"Toast above dialog",purpose:"Verify native layer ordering.",expected:"Both instances shown; toast visible above the dialog.",instructions:"Run, inspect the toast over the dialog, close the dialog and record your observation.",requires:both,manual:true},
  {id:"below",category:"overlay",title:"Toast below dialog",purpose:"Verify the lower toast layer.",expected:"Both instances shown; toast never covers the dialog. It may be dimmed or occluded by the backdrop.",instructions:"Inspect ordering, close the dialog, then mark your observation. Android host fallback may differ.",requires:both,manual:true},
  {id:"toast-first",category:"overlay",title:"Toast first, then dialog",purpose:"Check rehosting when a dialog is added.",expected:"Both shown; same toast instance stays above the dialog.",instructions:"Observe the original toast, then the dialog. Close the dialog and record ordering.",requires:both,manual:true},
  {id:"modal",category:"overlay",title:"RN Modal host",purpose:"Show native overlays from a React Native Modal.",expected:"Both overlays appear over the RN Modal.",instructions:"Open the host, start inside it, close the Burnt dialog and mark whether both overlays were visible.",requires:both,host:"modal",manual:true},
  {id:"nested",category:"overlay",title:"Nested RN Modal host",purpose:"Verify deeper modal presentation.",expected:"Both overlays appear over the nested RN Modal.",instructions:"Open the modal, then its nested host; start inside the nested host.",requires:both,host:"nested",manual:true},
  {id:"later-modal",category:"overlay",title:"Open RN Modal after toast",purpose:"Check external window ordering after native presentation.",expected:"Toast remains visible over the newly opened RN Modal; platform limitation may cause failure.",instructions:"Run on root. A modal opens after the toast shown event. Inspect visibility in the new modal.",requires:toast,manual:true},
  {id:"root-focus",category:"keyboard",title:"Toast while typing",purpose:"Verify a non-focusable toast does not steal input focus.",expected:"Toast shown, original input remains focused and keyboard stays open.",instructions:"Run to focus the test input automatically, then type and observe the keyboard. Record visual result.",requires:toast,keyboard:true,manual:true},
  {id:"dialog-focus",category:"keyboard",title:"Toast during native prompt",purpose:"Verify native dialog input and keyboard coexist with toast.",expected:"Prompt input retains focus and entered text while toast appears.",instructions:"Run, focus the prompt field within 4 seconds, type synthetic text, observe toast, then close the prompt.",requires:both,manual:true},
  {id:"fifo",category:"queue",title:"Enqueue A → B → C",purpose:"Verify FIFO presentation.",expected:"A, B, C shown in that exact order; each Continue action settles.",instructions:"Press Continue on all three dialogs. Native shown and action results are checked.",requires:dialog,timeout:90},
  {id:"replace",category:"queue",title:"Replace active dialog",purpose:"Verify replacement terminal reason.",expected:"A ends with replaced; B is shown and returns Continue.",instructions:"A is replaced automatically. Press Continue on B.",requires:dialog},
  {id:"reject",category:"queue",title:"Reject while active",purpose:"Verify reject policy without dismissing A.",expected:"B rejects ERR_DIALOG_ACTIVE; A still returns Continue.",instructions:"Keep A open until the rejection attempt; then press Continue.",requires:dialog},
  {id:"overflow",category:"queue",title:"Toast queue limit",purpose:"Verify 8 pending slots behind one persistent toast.",expected:"First eight pending requests accepted; ninth and tenth reject ERR_QUEUE_FULL; pending ephemeral requests expire.",instructions:"Run and observe automatic checks. No tapping needed.",requires:toast},
  {id:"background-dismiss",category:"lifecycle",title:"Dismiss on background",purpose:"Verify default lifecycle cleanup.",expected:"Shown toast ends with lifecycle after app backgrounds.",instructions:"After toast appears, press Home, reopen the app. Do not tap the toast.",requires:toast,timeout:90},
  {id:"resume-toast",category:"lifecycle",title:"Resume toast",purpose:"Verify same-host suspend/resume and remaining duration.",expected:"Same instance emits suspended → resumed → timeout; no second shown.",instructions:"Press Home within 3 seconds, wait a few seconds, return to the same app. Do not tap the toast.",requires:[...toast,"lifecycleResume"],timeout:90},
  {id:"resume-dialog",category:"lifecycle",title:"Resume prompt",purpose:"Verify same-host form value preservation.",expected:"Same instance suspends and resumes; synthetic value is preserved on Continue.",instructions:"Replace the field with TEST-123, press Home, reopen the app, then Continue. Keyboard need not reopen.",requires:[...dialog,"lifecycleResume"],timeout:90},
  {id:"tap",category:"touch",title:"Tap to dismiss",purpose:"Verify native tap dismissal.",expected:"Terminal reason tap.",instructions:"Tap the visible toast, not the background.",requires:toast},
  {id:"swipe",category:"touch",title:"Swipe to dismiss",purpose:"Verify native swipe dismissal.",expected:"Terminal reason swipe.",instructions:"Swipe the visible toast upward (or horizontally).",requires:toast},
  {id:"passthrough",category:"touch",title:"Outside touch passthrough",purpose:"Verify toast window does not block underlying controls.",expected:"Counter increases while persistent toast remains visible.",instructions:"Run, tap the counter below the toast, then verify toast is still visible and record result.",requires:toast,counter:true,manual:true},
  {id:"update",category:"update",title:"Update same instance",purpose:"Patch title, message and duration without replacing the native request.",expected:"One shown event, same instance times out after update.",instructions:"Observe the persistent toast change after one second; verify text updates in place.",requires:toast,manual:true},
  {id:"stale",category:"update",title:"Stale handle isolation",purpose:"Ensure stale dismiss/update cannot affect a replacement.",expected:"A replaced; stale update rejects ERR_HOST_UNAVAILABLE; B survives until its exact dismiss.",instructions:"Automatic test. Observe A and B.",requires:toast},
  {id:"exact-dialog",category:"update",title:"Dismiss queued dialog by handle",purpose:"Verify exact dismissal before presentation.",expected:"B ends programmatic without shown; A stays active until dismissed.",instructions:"Automatic test.",requires:dialog},
  {id:"rapid",category:"stress",title:"20 same-ID replacements",purpose:"Check terminal settlement during rapid replacement.",expected:"19 replaced results; final instance shown then programmatic; one terminal per instance.",instructions:"Automatic bounded burst; no manual tapping.",requires:toast},
  {id:"drain",category:"stress",title:"Dismiss all with pending requests",purpose:"Verify both lanes drain without presenting queued requests.",expected:"Six terminal programmatic results, pending instances never shown.",instructions:"Automatic test with 3 dialogs and 3 toasts.",requires:both},
  {id:"js-block",category:"stress",title:"Native timeout during blocked JS",purpose:"Verify native timer independent of JS.",expected:"Timeout event after bounded JS block, not proof of visual timing.",instructions:"Observe whether the 1s toast disappears while JS is blocked for 1.5s. UI briefly freezes intentionally.",requires:toast,manual:true},
] as const;
export type ScenarioId=typeof scenarios[number]["id"];
export type ScenarioDefinition=Scenario & {id:ScenarioId};
export const allScenarios:readonly ScenarioDefinition[]=scenarios;
export type EventRecord={id:string;instanceId:string;sequence:number;state:OverlayEvent["state"];reason?:string;code?:string};
export function eventMetadata(e:OverlayEvent):EventRecord{
  return {id:e.id,instanceId:e.instanceId,sequence:e.sequence,state:e.state,reason:e.reason,code:e.code};
}
export function missingCapabilities(s:ScenarioDefinition,c:Capabilities):string[]{
  return [...(!c.nativeAvailable?["nativeAvailable"]:[]),...s.requires.filter(k=>!c[k])];
}
export function codeOf(e:unknown){const code=(e as {code?:unknown}|null)?.code;return typeof code==="string"&&/^ERR_[A-Z_]+$/.test(code)?code:"UNEXPECTED";}
export function statesFor(events:readonly EventRecord[],instanceId:string){return events.filter(e=>e.instanceId===instanceId).map(e=>e.state);}
export function sameStates(events:readonly EventRecord[],instanceId:string,expected:readonly string[]){return statesFor(events,instanceId).join(",")===expected.join(",");}
export function dismissReason(r:OverlayDialogResult){return r.status==="dismissed"?r.reason:"action:"+r.actionId;}
export function combinedStatus(auto:"RUNNING"|"PASS"|"FAIL"|"CANCELLED",manual:boolean,observation?:"PASS"|"FAIL"){
  if(auto!=="PASS")return auto;
  return !manual?"PASS":observation??"CHECK";
}
export type ScenarioContext={
  dialog(options:DialogOptionsV2):DialogHandle;
  toast(options:ToastOptionsV2):ToastHandle;
  wait<T>(p:Promise<T>):Promise<T>;
  delay(ms:number):Promise<void>;
  events():readonly EventRecord[];
  check(ok:boolean,label:string):void;
  note(label:string):void;
  dismissAll():Promise<void>;
  openModal():void;
  focusInput():Promise<void>;
  outsideTaps():number;
};
export async function executeScenario(id:ScenarioId,c:ScenarioContext){
  const D=(title:string,options:Partial<DialogOptionsV2>={})=>c.dialog({title,message:"Behavior Lab — "+title,actions:[{id:"continue",title:"Continue"}],...options});
  const T=(title:string,options:Partial<ToastOptionsV2>={})=>c.toast({title,duration:0,layout:"banner",haptic:"none",theme:{layout:{position:"top"},overlay:{toastLayer:"aboveDialog"}},...options});
  const shown=async(h:DialogHandle|ToastHandle)=>{await c.wait(h.shown);c.check(statesFor(c.events(),h.instanceId).includes("shown"),"Native shown: "+h.id);};
  const dialogEnd=async(h:DialogHandle,expected:string)=>{const result=await c.wait(h.result);c.check(dismissReason(result)===expected,"Dialog terminal: "+dismissReason(result)+" (expected "+expected+")");return result;};
  const toastEnd=async(h:ToastHandle,expected:string)=>{const e=await c.wait(h.hidden);c.check(e.reason===expected,"Toast terminal: "+e.reason+" (expected "+expected+")");};
  const reject=async(p:Promise<unknown>,expected:string)=>{let actual="resolved";try{await c.wait(p);}catch(e){actual=codeOf(e);}c.check(actual===expected,"Expected "+expected+"; observed "+actual);};
  const prompt=[{id:"sample",type:"text" as const,label:"Test input",placeholder:"Type synthetic text",maxLength:80}];
  switch(id){
    case "above":case "below":case "modal":case "nested":case "toast-first":{
      let d:DialogHandle,t:ToastHandle;
      const options:Partial<ToastOptionsV2>={theme:{overlay:{toastLayer:id==="below"?"belowDialog":"aboveDialog"},layout:{position:"top"}}};
      if(id==="toast-first"){t=T("Toast first",options);await shown(t);await c.delay(600);d=D("Dialog second");await shown(d);}
      else {d=D("Native dialog");await shown(d);t=T("Native toast",options);await shown(t);}
      c.check(sameStates(c.events(),t.instanceId,["shown"]),"One toast shown event; layer placement requires visual check");
      return;
    }
    case "later-modal":{const t=T("Toast before RN Modal");await shown(t);c.openModal();return;}
    case "root-focus":{await c.focusInput();const t=T("Keyboard focus",{duration:10});await shown(t);return;}
    case "dialog-focus":{const d=D("Focus this field",{fields:prompt});await shown(d);await c.delay(4000);const t=T("Toast during prompt",{duration:10});await shown(t);return;}
    case "fifo":{
      const a=D("Dialog A");await shown(a);const b=D("Dialog B"),d=D("Dialog C");
      await dialogEnd(a,"action:continue");await shown(b);await dialogEnd(b,"action:continue");await shown(d);await dialogEnd(d,"action:continue");
      c.check(c.events().filter(e=>e.state==="shown").map(e=>e.instanceId).join(",")===[a,b,d].map(h=>h.instanceId).join(","),"FIFO shown order A → B → C");return;
    }
    case "replace":{const a=D("Dialog A");await shown(a);const b=D("Dialog B",{queuePolicy:"replace"});await dialogEnd(a,"replaced");await shown(b);await dialogEnd(b,"action:continue");return;}
    case "reject":{const a=D("Dialog A");await shown(a);const b=D("Rejected B",{queuePolicy:"reject"});await reject(b.result,"ERR_DIALOG_ACTIVE");await dialogEnd(a,"action:continue");c.check(!statesFor(c.events(),b.instanceId).includes("shown"),"B was never shown");return;}
    case "overflow":{
      const a=T("Persistent blocker");await shown(a);const pending=Array.from({length:10},(_,i)=>T("Pending "+(i+1),{duration:2}));
      await Promise.all(pending.slice(8).map(h=>reject(h.hidden,"ERR_QUEUE_FULL")));
      await Promise.all(pending.slice(0,8).map(h=>toastEnd(h,"expired")));
      c.check(pending.every(h=>!statesFor(c.events(),h.instanceId).includes("shown")),"No queued toast presented behind blocker");await c.wait(a.dismiss());await toastEnd(a,"programmatic");return;
    }
    case "background-dismiss":{const a=T("Background dismiss",{lifecycle:"dismiss"});await shown(a);await toastEnd(a,"lifecycle");return;}
    case "resume-toast":{const a=T("Resume toast — 12 seconds",{duration:12,lifecycle:"resume"});await shown(a);await toastEnd(a,"timeout");c.check(sameStates(c.events(),a.instanceId,["shown","suspended","resumed","hidden"]),"Same instance suspended/resumed exactly once");return;}
    case "resume-dialog":{const a=D("Resume prompt",{lifecycle:"resume",fields:prompt});await shown(a);const result=await dialogEnd(a,"action:continue");c.check(result.status==="action"&&result.values.sample==="TEST-123","Synthetic value matched (value not logged)");c.check(sameStates(c.events(),a.instanceId,["shown","suspended","resumed","hidden"]),"Same dialog instance resumed");return;}
    case "tap":case "swipe":{const a=T(id==="tap"?"Tap me":"Swipe me",{theme:{interaction:{tapToDismiss:id==="tap",swipeToDismiss:id==="swipe"}}});await shown(a);await toastEnd(a,id);return;}
    case "passthrough":{const a=T("Persistent — tap outside");await shown(a);return;}
    case "update":{const a=T("Before update");await shown(a);await c.delay(1000);await c.wait(a.update({title:"Updated in place",message:"Same instance, 3 seconds",duration:3}));await toastEnd(a,"timeout");c.check(sameStates(c.events(),a.instanceId,["shown","hidden"]),"Only one shown and one terminal event");return;}
    case "stale":{const a=T("Old instance",{id:"same"});await shown(a);const b=T("Replacement",{id:"same"});await toastEnd(a,"replaced");await shown(b);await c.wait(a.dismiss());await reject(a.update({title:"Stale"}),"ERR_HOST_UNAVAILABLE");await c.delay(300);c.check(sameStates(c.events(),b.instanceId,["shown"]),"Replacement still active");await c.wait(b.dismiss());await toastEnd(b,"programmatic");return;}
    case "exact-dialog":{const a=D("Active A");await shown(a);const b=D("Queued B");await c.wait(b.dismiss());await dialogEnd(b,"programmatic");c.check(!statesFor(c.events(),b.instanceId).includes("shown"),"Queued B never shown");await c.wait(a.dismiss());await dialogEnd(a,"programmatic");return;}
    case "rapid":{const list=Array.from({length:20},(_,i)=>T("Replacement "+(i+1),{id:"burst"}));await Promise.all(list.slice(0,-1).map(h=>toastEnd(h,"replaced")));const last=list[list.length-1];await shown(last);await c.wait(last.dismiss());await toastEnd(last,"programmatic");c.check(list.every(h=>c.events().filter(e=>e.instanceId===h.instanceId&&e.state==="hidden").length===1),"20 observed terminal events, one per instance");return;}
    case "drain":{const a=D("Active dialog"),t=T("Active toast");await Promise.all([shown(a),shown(t)]);const ds=[D("Queued dialog 1"),D("Queued dialog 2")],ts=[T("Queued toast 1"),T("Queued toast 2")];await c.dismissAll();await Promise.all([a,...ds].map(h=>dialogEnd(h,"programmatic")));await Promise.all([t,...ts].map(h=>toastEnd(h,"programmatic")));c.check([...ds,...ts].every(h=>!statesFor(c.events(),h.instanceId).includes("shown")),"Queued requests were not presented");return;}
    case "js-block":{const a=T("Native timeout",{duration:1});await shown(a);const end=Date.now()+1500;while(Date.now()<end){/* deliberate fixture-only bounded load */}await toastEnd(a,"timeout");c.note("JS blocked for 1.5s; event receipt alone cannot prove native visual timing.");return;}
  }
}
