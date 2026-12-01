import React, { useState, useEffect, useRef } from 'react';
import { Button, Modal, Platform, SafeAreaView, ScrollView, Text, TextInput, View } from 'react-native';
import * as Burnt from 'burnt';
import { requireOptionalNativeModule } from 'expo-modules-core';

import ThemeLab from './ThemeLab';
export default function App(){
  const [lab,setLab]=useState(false);
  return lab?<ThemeLab onExit={()=>setLab(false)}/>:<FoundationProbe onLab={()=>setLab(true)}/>;
}
function FoundationProbe({onLab}) {
  const [modal, setModal] = useState(false);
  const [nested, setNested] = useState(false);
  const [taps, setTaps] = useState(0);
  const [result, setResult] = useState('Not run');
  const [focused, setFocused] = useState(false);
  const probe = Platform.OS === 'android' ? requireOptionalNativeModule('BurntBannerProbe') : null;
  const coordinator = requireOptionalNativeModule('Burnt');
  const [layer,setLayer] = useState('aboveDialog');
  const [position,setPosition] = useState('top');
  const [events,setEvents] = useState([]);
  const serial = useRef(0);
  const toastHandle=useRef(null);
  useEffect(() => {
    if (!coordinator?.coordinatorProbeShow) return;
    // Older Expo event emitter shape may differ; report rather than claim compatibility.
    if (typeof coordinator.addListener !== 'function') { setResult('Coordinator event subscription unsupported'); return; }
    const sub = coordinator.addListener('onCoordinatorProbeEvent', event => {
      setEvents(old => [...old.slice(-9), `${event.kind} ${event.id} ${event.instanceId} #${event.sequence} ${event.state} ${event.reason ?? ''}`]);
    });
    return () => { sub?.remove?.(); };
  }, [coordinator]);
  const showCoordinator = (kind,policy='enqueue',duration=8,logicalId) => {
    const n = ++serial.current;
    const id = logicalId ?? `probe-${kind}-${n}`;
    const instanceId = `fixture-${Date.now()}-${n}`;
    const options = kind === 'dialog'
      ? {title:'Dialog host probe',queuePolicy:policy,dismissOnBack:true,dismissOnBackdrop:true,lifecycle:'dismiss',actions:[{id:'close',title:'Close',role:'cancel',appearance:'cancel'}],fields:[{id:'probe',type:'text',placeholder:'Keyboard / focus probe'}]}
      : {title:'Toast host probe',duration,lifecycle:'dismiss'};
    const theme = Burnt.resolveTheme(kind,kind === 'toast' ? {theme:{overlay:{toastLayer:layer},layout:{position}}} : {});
    return coordinator.coordinatorProbeShow(JSON.stringify({schemaVersion:2,kind,id,instanceId,options,theme}));
  };
  const run = async (fn) => {
    try { setResult(JSON.stringify(await fn()) ?? 'Invoked'); }
    catch (e) { setResult(e.code ?? e.message); }
  };
  const panel = (label) => <View style={{padding: 12, gap: 8}}>
    <Text>{label} | taps: {taps} | IME focus: {String(focused)}</Text>
    <TextInput placeholder="Focus before showing banner" onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={{borderWidth:1,padding:10}} />
    <Button title="Outside banner tap" onPress={() => setTaps(n => n + 1)} />
    <Button title="Custom banner" onPress={()=>run(async()=>{const handle=Burnt.showToast({title:'Native banner',message:'Long message '.repeat(14),theme:{layout:{position,variant:'banner'},overlay:{toastLayer:layer},surface:{backgroundColor:'#1E3A8A'},interaction:{tapToDismiss:true,swipeToDismiss:true}},duration:8});await handle.shown;return {id:handle.id,instanceId:handle.instanceId};})} />
    <Button title="Custom persistent pill" onPress={()=>run(async()=>{toastHandle.current=Burnt.showToast({id:'public-persistent',title:'Persistent pill',layout:'pill',duration:0,theme:{layout:{position},overlay:{toastLayer:layer}},haptic:'success'});await toastHandle.current.shown;return 'shown';})} />
    <Button title="Update public toast" onPress={()=>run(()=>toastHandle.current?.update({title:'Updated',message:'New message',duration:5,icon:{type:'none'},haptic:'warning',testID:'updated-toast'}))} />
    <Button title="Dismiss public toast" onPress={()=>run(()=>toastHandle.current?.dismiss())} />
    <Button title="Dismiss all public toasts" onPress={()=>run(()=>Burnt.dismissAllToasts())} />
    <Button title="Resume dialog — type then Home, return" onPress={()=>run(()=>Burnt.showDialog({title:'Resume values probe',lifecycle:'resume',fields:[{id:'value',type:'textarea',placeholder:'Type synthetic text',maxLength:80}],actions:[{id:'cancel',title:'Cancel',role:'cancel'},{id:'ok',title:'OK'}]}).result.then(r=>r.status==='action'?{status:r.status,actionId:r.actionId}:r))} />
    <Button title="Resume toast (10s) — Home then return" onPress={()=>run(async()=>{const h=Burnt.showToast({title:'Remaining-time probe',duration:10,lifecycle:'resume'});await h.shown;return 'shown';})} />
    <Button title="Dismiss default dialog — Home then return" onPress={()=>run(()=>Burnt.showDialog({title:'Dismiss lifecycle probe',lifecycle:'dismiss',actions:[{id:'close',title:'Close'}]}).result)} />
    <Button title="Stress 20 same-ID replacements" onPress={()=>run(async()=>{const handles=Array.from({length:20},(_,i)=>Burnt.showToast({id:'stress',title:'Synthetic '+i,duration:0}));await Burnt.dismissAllToasts();const settled=await Promise.allSettled(handles.map(h=>h.hidden));return {settled:settled.length,fulfilled:settled.filter(x=>x.status==='fulfilled').length};})} />
    <Button title="Legacy toast" onPress={() => run(() => Burnt.toast({title:'Legacy toast'}))} />
    <Button title="Legacy alert" onPress={() => run(() => Burnt.alert({title:'Legacy alert'}))} />
    <Button title="Dismiss legacy alerts" onPress={() => run(() => Burnt.dismissAllAlerts())} />
    <Button title="Confirm" onPress={() => run(() => Burnt.confirm({title:'Confirm fixture?'}))} />
    <Button title="Prompt" onPress={() => run(() => Burnt.prompt({title:'Prompt fixture', required:true}))} />
    <Button title="Custom V2 dialog — watermark / fields" onPress={()=>run(()=>Burnt.showDialog({
      message:'Long localized message. '.repeat(12),theme:{layout:{variant:'watermark'},icon:{descriptor:{type:'sfSymbol',name:'info.circle'},size:64},header:{separator:{visible:true}},actions:{appearances:{accent:{backgroundColor:'#047857',text:{color:'#FFFFFF'}}}}},
      fields:[{id:'name',type:'text',required:true,label:'Name',placeholder:'Type here',maxLength:12,validationMessage:'Name is required'},{id:'note',type:'textarea',placeholder:'Optional note'}],
      actions:[{id:'cancel',title:'Cancel',role:'cancel'},{id:'save',title:'Save and continue',appearance:'accent'},{id:'busy',title:'Loading',loading:true},{id:'disabled',title:'Disabled',disabled:true}]
    }).result)} />
    <Button title="Custom V2 prompt — leading" onPress={()=>run(()=>Burnt.prompt({title:'Optional value',theme:{layout:{variant:'leading'}},required:false,multiline:true,maxLength:10}))} />
    <Button title="Dismiss dialogs" onPress={() => run(() => Burnt.dismissAllDialogs())} />
    {probe && <Button title="Android banner probe (8s)" onPress={() => run(() => probe.showAsync())} />}
    {probe && <Button title="Dismiss probe" onPress={() => run(() => probe.dismissAsync())} />}
    {coordinator?.coordinatorProbeShow && <>
      <Text>Part 03 internal probe — not production renderers</Text>
      <Button title={`Layer: ${layer}`} onPress={() => setLayer(x => x==='aboveDialog'?'belowDialog':'aboveDialog')} />
      <Button title={`Position: ${position}`} onPress={() => setPosition(x=>x==='top'?'bottom':'top')} />
      <Button title="V2 toast 8s" onPress={()=>run(()=>showCoordinator('toast'))} />
      <Button title="V2 persistent toast (replace same ID)" onPress={()=>run(()=>showCoordinator('toast','enqueue',0,'persistent'))} />
      <Button title="Update persistent toast / 3s" onPress={()=>run(()=>coordinator.coordinatorProbeUpdateToast('persistent',null,JSON.stringify({title:'Updated probe',duration:3})))} />
      <Button title="V2 dialog" onPress={()=>run(()=>showCoordinator('dialog'))} />
      <Button title="V2 dialog then toast (after 500ms)" onPress={()=>run(async()=>{await showCoordinator('dialog');await new Promise(r=>setTimeout(r,500));await showCoordinator('toast');})} />
      <Button title="V2 toast then dialog (after 500ms)" onPress={()=>run(async()=>{await showCoordinator('toast');await new Promise(r=>setTimeout(r,500));await showCoordinator('dialog');})} />
      <Button title="Queue 10 toasts" onPress={()=>run(async()=>{for(let i=0;i<10;i++){try{await showCoordinator('toast');}catch(e){setEvents(old=>[...old.slice(-9),e.code??'rejected']);}}})} />
      <Button title="Dismiss all V2 dialogs" onPress={()=>run(()=>coordinator.coordinatorProbeDismissAll('dialog'))} />
      <Button title="Dismiss all V2 toasts" onPress={()=>run(()=>coordinator.coordinatorProbeDismissAll('toast'))} />
      <Text selectable>{events.join('\n')}</Text>
    </>}
    <Text selectable>Result: {result}</Text>
  </View>;
  return <SafeAreaView style={{flex:1}}><ScrollView keyboardShouldPersistTaps="always">
    <Button title="Open Theme Lab" onPress={onLab} />
    {panel('Activity/root')}
    <Button title="Open RN Modal" onPress={() => setModal(true)} />
    <Modal visible={modal} onRequestClose={() => setModal(false)}><SafeAreaView style={{flex:1}}><ScrollView keyboardShouldPersistTaps="always">
      {panel('RN Modal')}
      <Button title="Open nested modal" onPress={() => setNested(true)} />
      <Button title="Close modal" onPress={() => setModal(false)} />
      <Modal visible={nested} onRequestClose={() => setNested(false)}><SafeAreaView style={{flex:1}}><ScrollView keyboardShouldPersistTaps="always">
        {panel('Nested Modal')}
        <Button title="Close nested modal" onPress={() => setNested(false)} />
      </ScrollView></SafeAreaView></Modal>
    </ScrollView></SafeAreaView></Modal>
  </ScrollView></SafeAreaView>;
}
