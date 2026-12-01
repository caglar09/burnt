import React, {useEffect,useRef,useState} from "react";
import {AppState,Modal,Pressable,SafeAreaView,ScrollView,StyleSheet,Text,TextInput,View} from "react-native";
import * as Burnt from "burnt";
import type {DialogHandle,OverlayEvent,ToastHandle} from "burnt";
import {initialSettings,prepareThemes,dialogExample,toastExample} from "./themeLabExamples";
import type {LabSettings,DialogScenario} from "./themeLabExamples";
import {ActionButton as Button,Tabs,Section,NativeStatus,LogPanel,ErrorBanner,useLabLog} from "./LabUI";

function Choices<T extends string|number>({label,values,value,onChange}:{label:string;values:readonly T[];value:T;onChange:(v:T)=>void}){
  return <View style={styles.control}><Text style={styles.label}>{label}</Text><View style={styles.row}>{values.map(v=>
    <Pressable key={String(v)} accessibilityRole="button" accessibilityState={{selected:v===value}} accessibilityLabel={label+" "+v} onPress={()=>onChange(v)} style={[styles.chip,v===value&&styles.selected]}>
      <Text style={v===value?styles.selectedText:styles.chipText}>{String(v)}</Text>
    </Pressable>)}</View></View>;
}
function Toggle({label,value,onChange}:{label:string;value:boolean;onChange:(v:boolean)=>void}){
  return <Choices label={label} values={["Off","On"] as const} value={value?"On":"Off"} onChange={v=>onChange(v==="On")}/>;
}
export default function ThemeLab({onExit}:{onExit:()=>void}){
  const [settings,setSettings]=useState<LabSettings>(initialSettings);
  const [capabilities,setCapabilities]=useState(()=>Burnt.getCapabilities());
  const [appState,setAppState]=useState(String(AppState.currentState));
  const logs=useLabLog();
  const [tab,setTab]=useState<"Preview"|"Theme"|"Diagnostics">("Preview");
  const [showJSON,setShowJSON]=useState(false);
  const [resolved,setResolved]=useState("");
  const [modal,setModal]=useState(false),[nested,setNested]=useState(false),[sheet,setSheet]=useState(false);
  const [taps,setTaps]=useState(0),[focused,setFocused]=useState(false);
  const [busy,setBusy]=useState(false);
  const busyRef=useRef(false),mounted=useRef(true);
  const toast=useRef<ToastHandle|null>(null),dialog=useRef<DialogHandle|null>(null);
  const timers=useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const set=<K extends keyof LabSettings>(key:K,value:LabSettings[K])=>setSettings(old=>({...old,[key]:value}));
  function log(value:string){if(mounted.current)logs.info("Theme Lab",value);}
  function safeError(error:unknown,operation="Theme Lab"){if(mounted.current)logs.error(operation,error);}
  function meta(kind:string,event:OverlayEvent){
    log(kind+" "+event.id+" #"+event.sequence+" "+event.state+(event.reason?" / "+event.reason:""));
  }
  useEffect(()=>{
    mounted.current=true;
    const subs:Array<{remove():void}>=[];
    try{if(capabilities.dialogEvents)subs.push(Burnt.addDialogListener(e=>meta("dialog",e)));}catch(e){safeError(e);}
    try{if(capabilities.toastEvents)subs.push(Burnt.addToastListener(e=>meta("toast",e)));}catch(e){safeError(e);}
    subs.push(AppState.addEventListener("change",state=>{if(mounted.current)setAppState(state);log("AppState "+state);}));
    return()=>{mounted.current=false;subs.forEach(s=>s.remove());timers.current.forEach(clearTimeout);timers.current=[];};
  },[capabilities.dialogEvents,capabilities.toastEvents]);
  function later(fn:()=>void,ms:number){
    const timer=setTimeout(()=>{timers.current=timers.current.filter(t=>t!==timer);if(mounted.current)fn();},ms);
    timers.current.push(timer);
  }
  async function run(fn:()=>void|Promise<void>,operation="Command"){
    try{await fn();}catch(e){safeError(e,operation);}
  }
  async function ready(fn:(selection:Awaited<ReturnType<typeof prepareThemes>>)=>void|Promise<void>,operation="Resolve theme"){
    if(busyRef.current)return;
    busyRef.current=true;setBusy(true);
    try{
      const selection=await prepareThemes(settings);
      if(!mounted.current)return;
      const result={dialog:Burnt.resolveTheme("dialog",selection.dialog),toast:Burnt.resolveTheme("toast",selection.toast)};
      setResolved(JSON.stringify(result,null,2));
      await fn(selection);
    }catch(e){safeError(e,operation);}
    finally{busyRef.current=false;if(mounted.current)setBusy(false);}
  }
  function watchDialog(handle:DialogHandle){
    dialog.current=handle;
    const op="Dialog "+handle.id;
    void handle.result.then(result=>logs.info(op,result.status==="action"?"action "+result.actionId:result.reason),e=>safeError(e,op));
    void handle.shown.then(()=>logs.info(op,"shown"),e=>safeError(e,op));
  }
  function watchToast(handle:ToastHandle){
    toast.current=handle;
    const op="Toast "+handle.id;
    void handle.shown.then(()=>logs.info(op,"shown"),e=>safeError(e,op));
    void handle.hidden.then(e=>logs.info(op,"terminal: "+(e.reason??"unknown")),e=>safeError(e,op));
  }
  function showDialog(scenario:DialogScenario,withToast=false){
    void ready(selection=>{
      watchDialog(Burnt.showDialog(dialogExample(settings,selection.dialog,scenario)));
      if(withToast)later(()=>{void run(()=>watchToast(Burnt.showToast({...toastExample(settings,selection.toast),duration:8})));},1200);
    },"Show dialog / "+scenario);
  }
  function showToast(persistent=false){
    void ready(selection=>watchToast(Burnt.showToast({...toastExample(settings,selection.toast,"lab-live"),duration:persistent?0:settings.duration})),"Show toast / "+settings.toastVariant);
  }
  function stress(){
    void ready(async selection=>{
      const handles=Array.from({length:20},(_,i)=>Burnt.showToast({...toastExample(settings,selection.toast,"lab-stress"),title:"Replacement "+i,duration:0}));
      await Burnt.dismissAllToasts();
      const settled=await Promise.allSettled(handles.map(h=>h.hidden));
      log("Stress terminals: "+settled.length+"; fulfilled: "+settled.filter(x=>x.status==="fulfilled").length);
    });
  }
  function queue(){
    void ready(selection=>{
      for(let i=0;i<3;i++){
        try{watchDialog(Burnt.showDialog({...dialogExample(settings,selection.dialog,"standard"),title:"Queue "+(i+1),id:"lab-queue-"+i}));}catch(e){safeError(e);}
      }
    });
  }
  async function exit(){
    timers.current.forEach(clearTimeout);timers.current=[];
    await run(async()=>{if(capabilities.dialogHandles)await Burnt.dismissAllDialogs();if(capabilities.toastBanner)await Burnt.dismissAllToasts();});
    await run(()=>Burnt.configure({dialog:{theme:null,themeId:null},toast:{theme:null,themeId:null}}));
    onExit();
  }
  function panel(location:string){return <View style={styles.panel}>
    <Text style={styles.heading}>{location}</Text>
    {location!=="Root Activity / scene"&&<ErrorBanner error={logs.latestError}/>}
    {(!capabilities.dialogHandles||!capabilities.toastBanner)&&<Text style={styles.small}>Native v2 unavailable. See Diagnostics; theme editing remains available.</Text>}
    <Text style={styles.small}>AppState: {appState} · Outside taps: {taps} · Input focused: {String(focused)}</Text>
    <TextInput placeholder="Focus keyboard before showing toast" accessibilityLabel="Keyboard probe" testID="lab-keyboard" onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} style={styles.input}/>
    <Button title="Outside tap counter" onPress={()=>setTaps(n=>n+1)}/>
    <Text style={styles.heading}>Dialogs</Text>
    <Button title="Show dialog" disabled={busy||!capabilities.dialogHandles} onPress={()=>showDialog("standard")}/>
    <Button title="Title-less dialog" disabled={busy||!capabilities.dialogHandles} onPress={()=>showDialog("message-only")}/>
    <Button title="Four actions / loading / disabled" disabled={busy||!capabilities.dialogHandles} onPress={()=>showDialog("four-actions")}/>
    <Button title="Long content" disabled={busy||!capabilities.dialogHandles} onPress={()=>showDialog("long")}/>
    <Button title="Localized / RTL text" disabled={busy||!capabilities.dialogHandles} onPress={()=>showDialog("localized")}/>
    <Button title="Prompt fields" disabled={busy||!capabilities.dialogHandles} onPress={()=>showDialog("prompt")}/>
    <Text style={[styles.heading,{marginTop:16}]}>Scroll & keyboard</Text>
    <Text style={styles.small}>Header and actions stay fixed; scroll the body to the END markers. For tiny heights / large actions the whole card scrolls instead.</Text>
    <Button title="12 fields / long form" disabled={busy||!capabilities.dialogHandles} onPress={()=>showDialog("long-prompt")}/>
    <Button title="All six keyboard types" disabled={busy||!capabilities.dialogHandles} onPress={()=>showDialog("all-keyboards")}/>
    <Button title="Long textarea / nested scroll" disabled={busy||!capabilities.dialogHandles} onPress={()=>showDialog("long-textarea")}/>
    <Button title="Validation / scroll to first error" disabled={busy||!capabilities.dialogHandles} onPress={()=>showDialog("required-last")}/>
    <Button title="8 actions / constrained height fallback" disabled={busy||!capabilities.dialogHandles} onPress={()=>showDialog("fixed-chrome-stress")}/>
    <Button title="Prompt + toast after 1.2s" disabled={busy||!capabilities.dialogHandles||!capabilities.toastBanner} onPress={()=>showDialog("prompt",true)}/>
    <Text style={[styles.heading,{marginTop:16}]}>Toasts</Text>
    <Button title="Show toast" disabled={busy||!capabilities.toastBanner} onPress={()=>showToast()}/>
    <Button title="Persistent toast / replace same ID" disabled={busy||!capabilities.toastBanner} onPress={()=>showToast(true)}/>
    <Button title="Update last toast / 3s" disabled={!capabilities.toastBanner} onPress={()=>void run(async()=>{await toast.current?.update({title:"Updated in place",message:"Same instance",duration:3,icon:{type:"none"},haptic:"warning",testID:"lab-updated-toast"});})}/>
    <Button title="Dismiss last toast" disabled={!capabilities.toastBanner} onPress={()=>void run(async()=>{await toast.current?.dismiss();})}/>
    <Button title="Dismiss last dialog" disabled={!capabilities.dialogHandles} onPress={()=>void run(async()=>{await dialog.current?.dismiss();})}/>
    <Button title="Dismiss all dialogs / toasts" disabled={!capabilities.dialogHandles} onPress={()=>void run(async()=>{await Burnt.dismissAllDialogs();await Burnt.dismissAllToasts();})}/>
    <Text style={[styles.heading,{marginTop:16}]}>Stress & lifecycle</Text>
    <Button title="Queue three dialogs" disabled={busy||!capabilities.dialogHandles} onPress={queue}/>
    <Button title="Stress 20 replacements" disabled={busy||!capabilities.toastBanner} onPress={stress}/>
    <Button title="Native timeout during JS block (1.2s)" disabled={busy||!capabilities.toastBanner} onPress={()=>void ready(selection=>{
      const h=Burnt.showToast({...toastExample(settings,selection.toast),duration:1});watchToast(h);
      void h.shown.then(()=>{if(!mounted.current)return;const end=Date.now()+1200;while(Date.now()<end){/* deliberate bounded fixture-only JS load */}log("JS block ended");},safeError);
    })}/>
    <Button title="Legacy toast / alert" onPress={()=>void run(async()=>{await Burnt.toast({id:"lab-legacy",title:"Legacy toast",preset:"done"});await Burnt.alert({title:"Legacy alert",preset:"done"});})}/>
    <Text style={styles.small}>For resume: show persistent toast or prompt, type synthetic input, go Home, return. Rotate or destroy Activity to verify terminal cleanup.</Text>
  </View>;}
  return <SafeAreaView style={styles.screen}>
    <View style={{paddingHorizontal:16,paddingTop:8}}>
      <Text style={styles.title}>Theme Lab</Text>
      <Text style={styles.small}>Native renderer preview · edit tokens · inspect results</Text>
      <Button title="‹ Examples" secondary onPress={()=>void exit()}/>
      <Tabs items={["Preview","Theme","Diagnostics"] as const} value={tab} onChange={setTab}/>
    </View>
    <ErrorBanner error={logs.latestError} onOpen={()=>setTab("Diagnostics")}/>
    <ScrollView keyboardShouldPersistTaps="always" contentContainerStyle={styles.content}>
    {tab==="Diagnostics"&&<>
      <NativeStatus onRefresh={setCapabilities}/>
      <Section title="Negative tests" subtitle="Intentionally exercise unsupported and invalid requests.">
        <Button title="Try V2 toast capability" onPress={()=>void run(()=>watchToast(Burnt.showToast({title:"Capability check",duration:2})),"Capability probe")}/>
        <Button title="Unknown theme rejection" onPress={()=>void run(()=>{Burnt.resolveTheme("dialog",{themeId:"lab-unregistered-theme"});},"Unknown theme probe")}/>
      </Section>
      <LogPanel log={logs}/>
    </>}
    {tab==="Theme"&&<>
    <View style={styles.panel}><Text style={styles.heading}>Live theme editor</Text>
      <Choices label="Scope" values={["global","named","call"] as const} value={settings.scope} onChange={v=>set("scope",v)}/>
      <Choices label="Dialog layout" values={["standard","watermark","leading"] as const} value={settings.variant} onChange={v=>set("variant",v)}/>
      <Choices label="Toast layout" values={["banner","pill"] as const} value={settings.toastVariant} onChange={v=>set("toastVariant",v)}/>
      <Choices label="Accent" values={["#2563EB","#047857","#92400E","#7C3AED","#BE123C"]} value={settings.color} onChange={v=>set("color",v)}/>
      <Toggle label="Dark surface" value={settings.dark} onChange={v=>set("dark",v)}/>
      <Choices label="Radius" values={[0,12,20,32]} value={settings.radius} onChange={v=>set("radius",v)}/>
      <Choices label="Font size" values={[16,20,28,36]} value={settings.fontSize} onChange={v=>set("fontSize",v)}/>
      <Toggle label="Bundled sample font" value={settings.customFont} onChange={v=>set("customFont",v)}/>
      <Choices label="Icon" values={["none","symbol","asset","missing"] as const} value={settings.icon} onChange={v=>set("icon",v)}/>
      <Choices label="Dialog max height" values={["50%","70%","90%","full"] as const} value={settings.maxHeight} onChange={v=>set("maxHeight",v)}/>
      <Toggle label="Scrollable (overflow always reachable)" value={settings.scrollable} onChange={v=>set("scrollable",v)}/>
      <Toggle label="Header separator" value={settings.separator} onChange={v=>set("separator",v)}/>
      <Choices label="Position" values={["top","bottom"] as const} value={settings.position} onChange={v=>set("position",v)}/>
      <Choices label="Layer" values={["aboveDialog","belowDialog"] as const} value={settings.layer} onChange={v=>set("layer",v)}/>
      <Choices label="Animation" values={["fade","scale","slide","none"] as const} value={settings.animation} onChange={v=>set("animation",v)}/>
      <Toggle label="Reduce motion" value={settings.reduced} onChange={v=>set("reduced",v)}/>
      <Toggle label="Tap dismiss" value={settings.tap} onChange={v=>set("tap",v)}/>
      <Toggle label="Swipe dismiss" value={settings.swipe} onChange={v=>set("swipe",v)}/>
      <Choices label="Lifecycle" values={["dismiss","resume"] as const} value={settings.lifecycle} onChange={v=>set("lifecycle",v)}/>
      <Choices label="Dialog queue" values={["enqueue","replace","reject"] as const} value={settings.queuePolicy} onChange={v=>set("queuePolicy",v)}/>
      <Choices label="Toast duration (seconds)" values={[0,1,3,5,10]} value={settings.duration} onChange={v=>set("duration",v)}/>
      <Button title="Apply / inspect resolved theme" disabled={busy} onPress={()=>void ready(()=>log("Theme resolved"))}/>
      <Button title="Reset editor" onPress={()=>{setSettings(initialSettings);setResolved("");void run(()=>Burnt.configure({dialog:{theme:null,themeId:null},toast:{theme:null,themeId:null}}));}}/>
      {resolved!==""&&<Button title={showJSON?"Hide resolved JSON":"Show resolved JSON"} secondary onPress={()=>setShowJSON(x=>!x)}/>}
      {showJSON&&resolved!==""&&<Text selectable style={styles.mono}>{resolved}</Text>}
    </View>
    </>}
    {tab==="Preview"&&<>
      <Section title="Current configuration" subtitle={settings.scope+" · "+settings.variant+" dialog · "+settings.toastVariant+" toast · "+settings.position}>
        <Button title="Edit theme tokens" secondary onPress={()=>setTab("Theme")}/>
        <Button title={"Diagnostics / "+logs.errorCount+" errors"} secondary onPress={()=>setTab("Diagnostics")}/>
      </Section>
      {panel("Root Activity / scene")}
      <Button title="Open RN Modal" onPress={()=>setModal(true)}/>
      <Button title="Open bottom-sheet host (RN Modal)" onPress={()=>setSheet(true)}/>
    </>}
    </ScrollView>
    <Modal visible={modal} onRequestClose={()=>setModal(false)}><SafeAreaView style={styles.screen}><ScrollView keyboardShouldPersistTaps="always" contentContainerStyle={styles.content}>
      {panel("RN Modal")}<Button title="Open nested Modal" onPress={()=>setNested(true)}/><Button title="Close Modal" onPress={()=>setModal(false)}/>
      <Modal visible={nested} onRequestClose={()=>setNested(false)}><SafeAreaView style={styles.screen}><ScrollView keyboardShouldPersistTaps="always" contentContainerStyle={styles.content}>{panel("Nested RN Modal")}<Button title="Close nested Modal" onPress={()=>setNested(false)}/></ScrollView></SafeAreaView></Modal>
    </ScrollView></SafeAreaView></Modal>
    <Modal transparent visible={sheet} animationType="slide" onRequestClose={()=>setSheet(false)}><View style={styles.sheetBackdrop}><View style={styles.sheet}><ScrollView keyboardShouldPersistTaps="always">{panel("Bottom-sheet host")}<Button title="Close sheet" onPress={()=>setSheet(false)}/></ScrollView></View></View></Modal>
  </SafeAreaView>;
}
const styles=StyleSheet.create({
  screen:{flex:1,backgroundColor:"#F1F5F9"},content:{padding:16,paddingBottom:40},title:{fontSize:28,fontWeight:"700",color:"#0F172A"},
  heading:{fontSize:18,fontWeight:"600",color:"#0F172A",marginBottom:8},small:{fontSize:13,color:"#475569",marginVertical:6},
  panel:{padding:12,backgroundColor:"#FFFFFF",borderRadius:12,marginVertical:10,borderWidth:1,borderColor:"#E2E8F0"},
  control:{marginVertical:6},label:{fontSize:14,fontWeight:"600",color:"#334155",marginBottom:4},
  row:{flexDirection:"row",flexWrap:"wrap"},chip:{paddingHorizontal:12,paddingVertical:10,borderWidth:1,borderColor:"#CBD5E1",borderRadius:8,margin:3,minHeight:44,justifyContent:"center"},
  selected:{backgroundColor:"#1D4ED8",borderColor:"#1D4ED8"},chipText:{color:"#334155"},selectedText:{color:"#FFFFFF",fontWeight:"600"},
  input:{borderWidth:1,borderColor:"#94A3B8",borderRadius:8,padding:12,color:"#0F172A",marginVertical:8},
  mono:{fontSize:12,color:"#334155",backgroundColor:"#F8FAFC",padding:8},sheetBackdrop:{flex:1,justifyContent:"flex-end",backgroundColor:"#00000066"},
  sheet:{height:"75%",backgroundColor:"#F1F5F9",borderTopLeftRadius:20,borderTopRightRadius:20,padding:12},
});
