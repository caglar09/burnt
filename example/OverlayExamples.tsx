import React,{useEffect,useRef,useState} from "react";
import {Modal,SafeAreaView,ScrollView,Text,TextInput,View} from "react-native";
import * as Burnt from "burnt";
import type {DialogHandle,ToastHandle,OverlayEvent} from "burnt";
import {ActionButton as Button,ErrorBanner,LogPanel,Tabs,NativeStatus,Section,useLabLog,ui} from "./LabUI";

export default function OverlayExamples({onExit}:{onExit:()=>void}){
  const [modal,setModal]=useState(false),[nested,setNested]=useState(false);
  const [position,setPosition]=useState<"top"|"bottom">("top");
  const [layer,setLayer]=useState<"aboveDialog"|"belowDialog">("aboveDialog");
  const [policy,setPolicy]=useState<"enqueue"|"replace"|"reject">("enqueue");
  const [resume,setResume]=useState(false),[focused,setFocused]=useState(false);
  const [taps,setTaps]=useState(0);
  const logs=useLabLog();
  const [tab,setTab]=useState<"Scenarios"|"Diagnostics">("Scenarios");
  const [caps,setCaps]=useState(()=>Burnt.getCapabilities());
  const toast=useRef<ToastHandle|null>(null),dialog=useRef<DialogHandle|null>(null);
  const alive=useRef(true),timers=useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const log=(s:string)=>{if(alive.current)logs.info("Overlay",s);};
  const fail=(e:unknown,operation="Overlay command")=>{if(alive.current)logs.error(operation,e);};
  const run=(f:()=>void|Promise<void>,operation="Overlay command")=>{try{void Promise.resolve(f()).catch(e=>fail(e,operation));}catch(e){fail(e,operation);}};
  useEffect(()=>{
    alive.current=true;
    const subs:Array<{remove():void}>=[];
    const meta=(kind:string,e:OverlayEvent)=>log(kind+" "+e.instanceId+" #"+e.sequence+" "+e.state+" "+(e.reason??""));
    const c=Burnt.getCapabilities();
    try{if(c.dialogEvents)subs.push(Burnt.addDialogListener(e=>meta("dialog",e)));}catch(e){fail(e);}
    try{if(c.toastEvents)subs.push(Burnt.addToastListener(e=>meta("toast",e)));}catch(e){fail(e);}
    return()=>{alive.current=false;subs.forEach(s=>s.remove());timers.current.forEach(clearTimeout);};
  },[caps.dialogEvents,caps.toastEvents]);
  const later=(f:()=>void)=>{const timer=setTimeout(()=>{timers.current=timers.current.filter(t=>t!==timer);if(alive.current)run(f);},800);timers.current.push(timer);};
  function showToast(duration=8,id?:string,layout:"banner"|"pill"="banner"){
    const h=Burnt.showToast({id,title:"Native "+layout,message:"Overlay ordering sample",duration,layout,lifecycle:resume?"resume":"dismiss",theme:{layout:{position},overlay:{toastLayer:layer},interaction:{tapToDismiss:true,swipeToDismiss:true}}});
    toast.current=h;void h.shown.then(()=>logs.info("Toast "+h.id,"shown"),e=>fail(e,"Toast "+h.id));void h.hidden.then(e=>logs.info("Toast "+h.id,"terminal: "+e.reason),e=>fail(e,"Toast "+h.id));
    return h;
  }
  function showDialog(){
    const h=Burnt.showDialog({title:"Native dialog",message:"Type synthetic input for keyboard/resume tests.",queuePolicy:policy,lifecycle:resume?"resume":"dismiss",fields:[{id:"sample",type:"textarea",placeholder:"Synthetic input",maxLength:80}],actions:[{id:"cancel",title:"Cancel",role:"cancel"},{id:"ok",title:"OK"}]});
    dialog.current=h;void h.shown.then(()=>logs.info("Dialog "+h.id,"shown"),e=>fail(e,"Dialog "+h.id));void h.result.then(r=>logs.info("Dialog "+h.id,"terminal: "+(r.status==="action"?r.actionId:r.reason)),e=>fail(e,"Dialog "+h.id));
    return h;
  }
  async function exit(){
    timers.current.forEach(clearTimeout);timers.current=[];
    const c=Burnt.getCapabilities();
    try{if(c.dialogHandles)await Burnt.dismissAllDialogs();if(c.toastBanner)await Burnt.dismissAllToasts();}catch(e){fail(e);}
    onExit();
  }
  const panel=(label:string)=><View style={ui.card}>
    <Text style={ui.heading}>{label}</Text>{label!=="Root"&&<ErrorBanner error={logs.latestError}/>}
    {(!caps.dialogHandles||!caps.toastBanner)&&<Text style={ui.detail}>V2 blocked. Open Diagnostics to see native methods.</Text>}
    <Text>Outside taps: {taps} · Keyboard focused: {String(focused)}</Text>
    <TextInput placeholder="Focus before toast" onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} style={{borderWidth:1,padding:10}}/>
    <Button title="Outside tap counter" onPress={()=>setTaps(n=>n+1)}/>
    <Button title={"Position: "+position} onPress={()=>setPosition(x=>x==="top"?"bottom":"top")}/>
    <Button title={"Layer: "+layer} onPress={()=>setLayer(x=>x==="aboveDialog"?"belowDialog":"aboveDialog")}/>
    <Button title={"Queue: "+policy} onPress={()=>setPolicy(x=>x==="enqueue"?"replace":x==="replace"?"reject":"enqueue")}/>
    <Button title={"Lifecycle: "+(resume?"resume":"dismiss")} onPress={()=>setResume(x=>!x)}/>
    <Button title="Show native banner (8s)" disabled={!caps.toastBanner} onPress={()=>run(()=>{showToast();},"Show banner")}/>
    <Button title="Persistent pill / same-ID replacement" disabled={!caps.toastBanner} onPress={()=>run(()=>{showToast(0,"example-persistent","pill");})}/>
    <Button title="Update persistent toast (3s)" disabled={!caps.toastBanner} onPress={()=>run(async()=>{await toast.current?.update({title:"Updated",duration:3,haptic:"warning",icon:{type:"none"}});})}/>
    <Button title="Show native prompt" disabled={!caps.dialogHandles} onPress={()=>run(()=>{showDialog();},"Show prompt")}/>
    <Button title="Dialog then toast" disabled={!caps.dialogHandles||!caps.toastBanner} onPress={()=>run(()=>{showDialog();later(()=>{showToast();});})}/>
    <Button title="Toast then dialog" disabled={!caps.dialogHandles||!caps.toastBanner} onPress={()=>run(()=>{showToast();later(()=>{showDialog();});})}/>
    <Button title="Two dialogs (queue policy)" disabled={!caps.dialogHandles} onPress={()=>run(()=>{showDialog();showDialog();})}/>
    <Button title="Queue 10 toasts behind persistent" disabled={!caps.toastBanner} onPress={()=>run(()=>{showToast(0,"queue-blocker");for(let i=0;i<10;i++){try{showToast(3,"queue-"+i);}catch(e){fail(e);}}})}/>
    <Button title="Resume test: 10s toast" disabled={!caps.toastBanner} onPress={()=>run(()=>{showToast(10);},"Resume test")}/>
    <Button title="Dismiss exact dialog" disabled={!caps.dialogHandles} onPress={()=>run(async()=>{await dialog.current?.dismiss();})}/>
    <Button title="Dismiss exact toast" disabled={!caps.toastBanner} onPress={()=>run(async()=>{await toast.current?.dismiss();})}/>
    <Button title="Dismiss all" disabled={!caps.dialogHandles||!caps.toastBanner} onPress={()=>run(async()=>{await Burnt.dismissAllDialogs();await Burnt.dismissAllToasts();})}/>
    <Button title="Clear event history" secondary onPress={logs.clear}/>
  </View>;
  return <SafeAreaView style={ui.screen}><View style={{paddingHorizontal:16}}><Text style={ui.heading}>Overlay & lifecycle</Text><Button title="‹ Examples" secondary onPress={()=>void exit()}/><Tabs items={["Scenarios","Diagnostics"] as const} value={tab} onChange={setTab}/></View><ErrorBanner error={logs.latestError} onOpen={()=>setTab("Diagnostics")}/><ScrollView keyboardShouldPersistTaps="always" contentContainerStyle={ui.content}>
    {tab==="Diagnostics"?<><NativeStatus onRefresh={setCaps}/><LogPanel log={logs}/></>:<><Section title="Host scenarios" subtitle="Exercise actual native windows, focus and lifecycle."><Button title="Open RN Modal" onPress={()=>setModal(true)}/></Section>{panel("Root")}</>}
    </ScrollView>
    <Modal visible={modal} onRequestClose={()=>{setNested(false);setModal(false);}}><SafeAreaView style={{flex:1}}><ScrollView keyboardShouldPersistTaps="always">
      <Button title="Close Modal" onPress={()=>{setNested(false);setModal(false);}}/>
      <Button title="Open nested Modal" onPress={()=>setNested(true)}/>
      {panel("RN Modal")}
      <Modal visible={nested} onRequestClose={()=>setNested(false)}><SafeAreaView style={{flex:1}}><ScrollView keyboardShouldPersistTaps="always">
        <Button title="Close nested Modal" onPress={()=>setNested(false)}/>{panel("Nested RN Modal")}
      </ScrollView></SafeAreaView></Modal>
    </ScrollView></SafeAreaView></Modal>
  </SafeAreaView>;
}
