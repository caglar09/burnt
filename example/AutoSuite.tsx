import React,{useEffect,useRef,useState} from "react";
import {SafeAreaView,ScrollView,Text,View} from "react-native";
import * as Burnt from "burnt";
import type {DialogHandle,DialogOptionsV2,ToastHandle,ToastOptionsV2} from "burnt";
import {ActionButton as Button,NativeStatus,Section,palette,ui} from "./LabUI";

type Check={ok:boolean;name:string;detail:string};
const ok:DialogOptionsV2["actions"]=[{id:"ok",title:"OK",role:"default"}];
function within<T>(promise:Promise<T>,ms=30000):Promise<T>{
  return Promise.race([promise,new Promise<never>((_,reject)=>setTimeout(()=>reject(new Error("timed out")),ms))]);
}
const codeOf=(e:unknown)=>String((e as {code?:unknown;message?:unknown})?.code??(e as {message?:unknown})?.message??e);
const settled=(promise:Promise<unknown>)=>within(promise).then(()=>"resolved",codeOf);
async function cleanup(){
  try{await Burnt.dismissAllDialogs();await Burnt.dismissAllToasts();}catch{/* nothing to clean up */}
}
function toast(options:ToastOptionsV2):ToastHandle{
  const handle=Burnt.showToast(options);
  // Terminal promises are awaited selectively; keep the others from going unhandled.
  handle.shown.catch(()=>{});handle.hidden.catch(()=>{});
  return handle;
}
function dialog(options:DialogOptionsV2):DialogHandle{
  const handle=Burnt.showDialog(options);
  handle.shown.catch(()=>{});handle.result.catch(()=>{});
  return handle;
}

export default function AutoSuite({onExit}:{onExit:()=>void}){
  const [checks,setChecks]=useState<Check[]>([]);
  const [status,setStatus]=useState<"idle"|"running"|"done">("idle");
  const [capabilities,setCapabilities]=useState(()=>Burnt.getCapabilities());
  const alive=useRef(true);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;void cleanup();};},[]);
  const ready=capabilities.dialogHandles&&capabilities.toastBanner;
  const failed=checks.filter(c=>!c.ok).length;

  function check(passed:boolean,name:string,detail=""){
    if(alive.current)setChecks(old=>[...old,{ok:passed,name,detail}]);
  }
  function stop(){if(!alive.current)throw new Error("left the screen");}

  async function runAll(){
    setChecks([]);setStatus("running");
    await cleanup();
    const started=Date.now(),at=()=>((Date.now()-started)/1000).toFixed(1)+"s";
    try{
      // Two default toasts with different IDs: the queued one must still be presented.
      const first=toast({id:"auto-first",title:"First default toast"}),second=toast({id:"auto-second",title:"Second default toast"});
      await within(first.shown);
      const firstEnd=await within(first.hidden);check(firstEnd.reason==="timeout","First default toast times out",firstEnd.reason+" at "+at());
      const secondShown=await settled(second.shown);check(secondShown==="resolved","Queued default toast is shown",secondShown+" at "+at());
      const secondEnd=await within(second.hidden);check(secondEnd.reason==="timeout","Queued default toast times out",secondEnd.reason);
      stop();

      const blocker=toast({id:"auto-blocker",title:"Persistent blocker",duration:0});await within(blocker.shown);
      const queuedAt=Date.now();
      const queued=Array.from({length:10},(_,i)=>toast({id:"auto-q"+i,title:"Queued "+(i+1),duration:2}));
      const overflow=await Promise.all(queued.slice(8).map(h=>settled(h.hidden)));
      check(overflow.every(c=>c==="ERR_QUEUE_FULL"),"9th and 10th queued toasts are rejected",overflow.join(", "));
      const reasons=await Promise.all(queued.slice(0,8).map(h=>within(h.hidden).then(e=>e.reason)));
      const waited=(Date.now()-queuedAt)/1000,ttl=Burnt.OVERLAY_LIMITS.toastQueueTtlMs/1000;
      check(reasons.every(r=>r==="expired")&&waited>ttl-1&&waited<ttl+2,"Queued toasts expire after "+ttl+"s",waited.toFixed(1)+"s");
      await within(blocker.dismiss());
      check((await within(blocker.hidden)).reason==="programmatic","Persistent toast dismisses");
      stop();

      const updated=toast({id:"auto-update",title:"Before update"});await within(updated.shown);
      await within(updated.update({title:"After update",duration:2}));
      check((await within(updated.hidden)).reason==="timeout","Updated toast times out");

      const old=toast({id:"auto-same",title:"Old instance"});await within(old.shown);
      const next=toast({id:"auto-same",title:"New instance"});
      check((await within(old.hidden)).reason==="replaced","Same ID replaces the visible toast");
      await within(next.shown);await within(next.dismiss());await within(next.hidden);
      stop();

      const plain=dialog({title:"Auto dialog",message:"Dismissed by the suite",actions:ok});
      await within(plain.shown);await within(plain.dismiss());
      const plainResult=await within(plain.result);
      check(plainResult.status==="dismissed","Dialog shows and dismisses",plainResult.status);

      const active=dialog({title:"Active dialog",actions:ok});await within(active.shown);
      const rejected=dialog({title:"Rejected dialog",queuePolicy:"reject",actions:ok});
      const rejection=await settled(rejected.result);
      check(rejection==="ERR_DIALOG_ACTIVE","Reject queue policy",rejection);
      await within(Burnt.dismissAllDialogs());await within(active.result);
    }catch(e){check(false,"Suite stopped",codeOf(e));}
    if(alive.current)setStatus("done");
  }

  async function tappedDialog(){
    try{
      const result=await dialog({title:"Tap Continue",message:"Keep the prefilled value",
        fields:[{id:"name",type:"text",label:"Name",value:"abc"}],
        actions:[{id:"go",title:"Continue",role:"default"}]}).result;
      check(result.status==="action"&&result.actionId==="go"&&result.values?.name==="abc","Tapped action returns the field value",result.status);
    }catch(e){check(false,"Tapped dialog",codeOf(e));}
  }
  function rotationToast(){
    toast({id:"auto-wide",title:"Persistent wide toast",message:"Rotate the device. The banner must follow the window width.",
      duration:0,theme:{layout:{width:"full",maxWidth:"full"}}});
  }

  return <SafeAreaView style={ui.screen}><ScrollView contentContainerStyle={ui.content}>
    <Button title="‹ Back" secondary onPress={onExit}/>
    <NativeStatus onRefresh={setCapabilities}/>
    <Section title="Automatic checks" subtitle="Toast queue, limits, update, replace and dialog lifecycle. Takes about 30 seconds; do not touch the screen.">
      <Button title={status==="running"?"Running…":"Run auto suite"} disabled={!ready||status==="running"} onPress={()=>void runAll()}/>
    </Section>
    <Section title="Needs you" subtitle="Cases that require a tap or a rotation.">
      <Button title="Tapped dialog action" disabled={!ready||status==="running"} onPress={()=>void tappedDialog()}/>
      <Button title="Show wide persistent toast" secondary disabled={!ready||status==="running"} onPress={rotationToast}/>
      <Button title="Dismiss all" secondary disabled={!ready} onPress={()=>void cleanup()}/>
    </Section>
    <Section title="Results" subtitle={checks.length?checks.length-failed+" passed · "+failed+" failed"+(status==="done"?" · SUITE FINISHED":""):"Nothing run yet."}>
      {checks.map((c,i)=><View key={i} style={[ui.entry,{borderLeftColor:c.ok?palette.success:palette.danger}]}>
        <Text style={[ui.entryTitle,{color:c.ok?palette.success:palette.danger}]}>{c.ok?"PASS":"FAIL"} · {c.name}</Text>
        {!!c.detail&&<Text style={ui.detail}>{c.detail}</Text>}
      </View>)}
    </Section>
  </ScrollView></SafeAreaView>;
}
