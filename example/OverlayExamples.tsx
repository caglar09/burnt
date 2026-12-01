import React,{useEffect,useRef,useState} from "react";
import {Button,Modal,SafeAreaView,ScrollView,Text,TextInput,View} from "react-native";
import * as Burnt from "burnt";
import type {DialogHandle,ToastHandle,OverlayEvent} from "burnt";

export default function OverlayExamples({onExit}:{onExit:()=>void}){
  const [modal,setModal]=useState(false),[nested,setNested]=useState(false);
  const [position,setPosition]=useState<"top"|"bottom">("top");
  const [layer,setLayer]=useState<"aboveDialog"|"belowDialog">("aboveDialog");
  const [policy,setPolicy]=useState<"enqueue"|"replace"|"reject">("enqueue");
  const [resume,setResume]=useState(false),[focused,setFocused]=useState(false);
  const [taps,setTaps]=useState(0),[history,setHistory]=useState<string[]>([]);
  const toast=useRef<ToastHandle|null>(null),dialog=useRef<DialogHandle|null>(null);
  const alive=useRef(true),timers=useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const log=(s:string)=>{if(alive.current)setHistory(old=>[...old.slice(-49),s]);};
  const fail=(e:unknown)=>{const code=(e as {code?:unknown}|null)?.code;log("Error: "+(typeof code==="string"?code:"unexpected"));};
  const run=(f:()=>void|Promise<void>)=>{try{void Promise.resolve(f()).catch(fail);}catch(e){fail(e);}};
  useEffect(()=>{
    alive.current=true;
    const subs:Array<{remove():void}>=[];
    const meta=(kind:string,e:OverlayEvent)=>log(kind+" "+e.instanceId+" #"+e.sequence+" "+e.state+" "+(e.reason??""));
    const c=Burnt.getCapabilities();
    try{if(c.dialogEvents)subs.push(Burnt.addDialogListener(e=>meta("dialog",e)));}catch(e){fail(e);}
    try{if(c.toastEvents)subs.push(Burnt.addToastListener(e=>meta("toast",e)));}catch(e){fail(e);}
    return()=>{alive.current=false;subs.forEach(s=>s.remove());timers.current.forEach(clearTimeout);};
  },[]);
  const later=(f:()=>void)=>{const timer=setTimeout(()=>{timers.current=timers.current.filter(t=>t!==timer);if(alive.current)run(f);},800);timers.current.push(timer);};
  function showToast(duration=8,id?:string,layout:"banner"|"pill"="banner"){
    const h=Burnt.showToast({id,title:"Native "+layout,message:"Overlay ordering sample",duration,layout,lifecycle:resume?"resume":"dismiss",theme:{layout:{position},overlay:{toastLayer:layer},interaction:{tapToDismiss:true,swipeToDismiss:true}}});
    toast.current=h;void h.shown.catch(fail);void h.hidden.then(e=>log("Toast terminal: "+e.reason),fail);
    return h;
  }
  function showDialog(){
    const h=Burnt.showDialog({title:"Native dialog",message:"Type synthetic input for keyboard/resume tests.",queuePolicy:policy,lifecycle:resume?"resume":"dismiss",fields:[{id:"sample",type:"textarea",placeholder:"Synthetic input",maxLength:80}],actions:[{id:"cancel",title:"Cancel",role:"cancel"},{id:"ok",title:"OK"}]});
    dialog.current=h;void h.shown.catch(fail);void h.result.then(r=>log("Dialog terminal: "+(r.status==="action"?r.actionId:r.reason)),fail);
    return h;
  }
  async function exit(){
    timers.current.forEach(clearTimeout);timers.current=[];
    const c=Burnt.getCapabilities();
    try{if(c.dialogHandles)await Burnt.dismissAllDialogs();if(c.toastBanner)await Burnt.dismissAllToasts();}catch(e){fail(e);}
    onExit();
  }
  const panel=(label:string)=><View style={{padding:12}}>
    <Text style={{fontSize:20,fontWeight:"bold"}}>{label}</Text>
    <Text>Outside taps: {taps} · Keyboard focused: {String(focused)}</Text>
    <TextInput placeholder="Focus before toast" onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} style={{borderWidth:1,padding:10}}/>
    <Button title="Outside tap counter" onPress={()=>setTaps(n=>n+1)}/>
    <Button title={"Position: "+position} onPress={()=>setPosition(x=>x==="top"?"bottom":"top")}/>
    <Button title={"Layer: "+layer} onPress={()=>setLayer(x=>x==="aboveDialog"?"belowDialog":"aboveDialog")}/>
    <Button title={"Queue: "+policy} onPress={()=>setPolicy(x=>x==="enqueue"?"replace":x==="replace"?"reject":"enqueue")}/>
    <Button title={"Lifecycle: "+(resume?"resume":"dismiss")} onPress={()=>setResume(x=>!x)}/>
    <Button title="Show native banner (8s)" onPress={()=>run(()=>{showToast();})}/>
    <Button title="Persistent pill / same-ID replacement" onPress={()=>run(()=>{showToast(0,"example-persistent","pill");})}/>
    <Button title="Update persistent toast (3s)" onPress={()=>run(async()=>{await toast.current?.update({title:"Updated",duration:3,haptic:"warning",icon:{type:"none"}});})}/>
    <Button title="Show native prompt" onPress={()=>run(()=>{showDialog();})}/>
    <Button title="Dialog then toast" onPress={()=>run(()=>{showDialog();later(()=>{showToast();});})}/>
    <Button title="Toast then dialog" onPress={()=>run(()=>{showToast();later(()=>{showDialog();});})}/>
    <Button title="Two dialogs (queue policy)" onPress={()=>run(()=>{showDialog();showDialog();})}/>
    <Button title="Queue 10 toasts behind persistent" onPress={()=>run(()=>{showToast(0,"queue-blocker");for(let i=0;i<10;i++){try{showToast(3,"queue-"+i);}catch(e){fail(e);}}})}/>
    <Button title="Resume test: 10s toast" onPress={()=>run(()=>{showToast(10);})}/>
    <Button title="Dismiss exact dialog" onPress={()=>run(async()=>{await dialog.current?.dismiss();})}/>
    <Button title="Dismiss exact toast" onPress={()=>run(async()=>{await toast.current?.dismiss();})}/>
    <Button title="Dismiss all" onPress={()=>run(async()=>{await Burnt.dismissAllDialogs();await Burnt.dismissAllToasts();})}/>
    <Button title="Clear event history" onPress={()=>setHistory([])}/>
    <Text selectable>{history.join("\n")}</Text>
  </View>;
  return <SafeAreaView style={{flex:1}}><ScrollView keyboardShouldPersistTaps="always">
    <Button title="Back to examples" onPress={()=>void exit()}/>
    <Button title="Open RN Modal" onPress={()=>setModal(true)}/>
    {panel("Root")}
    <Modal visible={modal} onRequestClose={()=>{setNested(false);setModal(false);}}><SafeAreaView style={{flex:1}}><ScrollView keyboardShouldPersistTaps="always">
      <Button title="Close Modal" onPress={()=>{setNested(false);setModal(false);}}/>
      <Button title="Open nested Modal" onPress={()=>setNested(true)}/>
      {panel("RN Modal")}
      <Modal visible={nested} onRequestClose={()=>setNested(false)}><SafeAreaView style={{flex:1}}><ScrollView keyboardShouldPersistTaps="always">
        <Button title="Close nested Modal" onPress={()=>setNested(false)}/>{panel("Nested RN Modal")}
      </ScrollView></SafeAreaView></Modal>
    </ScrollView></SafeAreaView></Modal>
  </ScrollView></SafeAreaView>;
}
