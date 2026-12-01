import React,{useEffect,useRef,useState} from "react";
import {AppState,Modal,Platform,Pressable,SafeAreaView,ScrollView,Text,TextInput,View} from "react-native";
import * as Burnt from "burnt";
import type {DialogHandle,ToastHandle,OverlayEvent,DialogOptionsV2,ToastOptionsV2} from "burnt";
import {ActionButton as Button,ErrorBanner,LogPanel,NativeStatus,Section,useLabLog,ui,palette} from "./LabUI";
import {allScenarios,categories,combinedStatus,codeOf,eventMetadata,executeScenario,missingCapabilities} from "./behaviorScenarios";
import type {Category,ScenarioDefinition,ScenarioId,EventRecord,Host,ScenarioContext} from "./behaviorScenarios";

type Auto="RUNNING"|"PASS"|"FAIL"|"CANCELLED";
type Observation="PASS"|"FAIL";
type Result={auto:Auto;manual?:Observation;checks:string[];events:EventRecord[];started:string;finished?:string;error?:string;host:Host;platform:string};
type Session={scenario:ScenarioDefinition;prefix:string;serial:number;result:Result;handles:Array<DialogHandle|ToastHandle>;stop:Promise<never>;cancel:()=>void;timers:Set<ReturnType<typeof setTimeout>>;deadline?:ReturnType<typeof setTimeout>};
let serial=0;
function createSession(scenario:ScenarioDefinition,host:Host):Session {
  let cancel!:()=>void;
  const stop=new Promise<never>((_,reject)=>{cancel=()=>reject(new Error("Run stopped"));});
  void stop.catch(()=>{});
  return {scenario,prefix:"lab-"+Date.now().toString(36)+"-"+(++serial).toString(36)+"-",serial:0,handles:[],stop,cancel,timers:new Set(),result:{auto:"RUNNING",checks:[],events:[],started:new Date().toISOString(),host,platform:Platform.OS}};
}
function stopSession(s:Session){if(s.deadline)clearTimeout(s.deadline);s.timers.forEach(clearTimeout);s.timers.clear();s.cancel();}
function Status({value}:{value:string}){
  const color=value==="PASS"?palette.success:value==="FAIL"?palette.danger:value==="RUNNING"||value==="CHECK"?"#92400E":palette.muted;
  return <View style={{alignSelf:"flex-start",borderRadius:8,paddingHorizontal:9,paddingVertical:5,backgroundColor:value==="PASS"?"#D1FAE5":value==="FAIL"?"#FEE2E2":value==="RUNNING"||value==="CHECK"?"#FEF3C7":"#E2E8F0"}}><Text style={{fontWeight:"700",fontSize:11,color}}>{value}</Text></View>;
}
export default function OverlayExamples({onExit}:{onExit:()=>void}){
  const [category,setCategory]=useState<Category|null>(null),[selected,setSelected]=useState<ScenarioId|null>(null);
  const [results,setResults]=useState<Partial<Record<ScenarioId,Result>>>({});
  const [active,setActive]=useState<ScenarioId|null>(null),[cleaning,setCleaning]=useState(false);
  const [caps,setCaps]=useState(()=>Burnt.getCapabilities());
  const [host,setHost]=useState<Host>("root"),[hostReady,setHostReady]=useState(false);
  const [focused,setFocused]=useState(false),[taps,setTaps]=useState(0);
  const [showEvents,setShowEvents]=useState(false),[showReport,setShowReport]=useState(false);
  const session=useRef<Session|null>(null),alive=useRef(true),lock=useRef(false);
  const input=useRef<TextInput>(null),focus=useRef(false),counter=useRef(0);
  const log=useLabLog();
  const scenario=allScenarios.find(s=>s.id===selected);
  const publish=(s:Session)=>{if(alive.current)setResults(old=>({...old,[s.scenario.id]:{...s.result,checks:[...s.result.checks],events:[...s.result.events]}}));};
  const record=(s:Session,label:string)=>{s.result.checks.push(label);publish(s);log.info(s.scenario.title,label);};
  const observe=(kind:string,event:OverlayEvent)=>{
    const s=session.current;if(!s||!event.id.startsWith(s.prefix))return;
    const e=eventMetadata(event);
    if(s.result.events.length>=200){s.result.events.shift();}
    s.result.events.push(e);publish(s);
    log.info(s.scenario.title,kind+" "+e.id.slice(s.prefix.length)+" #"+e.sequence+" "+e.state+" "+(e.reason??e.code??""));
  };
  useEffect(()=>{
    alive.current=true;
    const subs:Array<{remove():void}>=[];
    try{if(caps.dialogEvents)subs.push(Burnt.addDialogListener(e=>observe("dialog",e)));}catch(e){log.error("Dialog subscription",e);}
    try{if(caps.toastEvents)subs.push(Burnt.addToastListener(e=>observe("toast",e)));}catch(e){log.error("Toast subscription",e);}
    const app=AppState.addEventListener("change",state=>{const s=session.current;if(s)record(s,"AppState: "+state);});
    return()=>{subs.forEach(s=>s.remove());app.remove();};
  },[caps.dialogEvents,caps.toastEvents]);
  useEffect(()=>()=>{alive.current=false;const s=session.current;session.current=null;if(s){stopSession(s);s.handles.forEach(h=>{void h.dismiss().catch(()=>{});});}},[]);
  const dismissAll=async()=>{const c=Burnt.getCapabilities();const jobs:Promise<unknown>[]=[];if(c.dialogHandles)jobs.push(Burnt.dismissAllDialogs());if(c.toastBanner)jobs.push(Burnt.dismissAllToasts());await Promise.all(jobs);};
  async function finish(s:Session,status:Auto,manual?:Observation,error?:string){
    if(session.current!==s)return;
    session.current=null;stopSession(s);s.result.auto=status;s.result.manual=manual;s.result.error=error;s.result.finished=new Date().toISOString();publish(s);
    lock.current=true;if(alive.current){setCleaning(true);setActive(null);}
    try{await dismissAll();}catch(e){log.error("Reset native overlays",e);}
    finally{lock.current=false;if(alive.current)setCleaning(false);}
  }
  async function reset(closeHost=false){
    const s=session.current;
    if(s)await finish(s,"CANCELLED");
    else if(!lock.current){lock.current=true;setCleaning(true);try{await dismissAll();}catch(e){log.error("Reset native overlays",e);}finally{lock.current=false;if(alive.current)setCleaning(false);}}
    if(alive.current&&closeHost){setHost("root");setHostReady(false);}
  }
  async function exit(){if(lock.current)return;await reset(true);onExit();}
  function start(scenario:ScenarioDefinition){
    if(lock.current||session.current||missingCapabilities(scenario,Burnt.getCapabilities()).length)return;
    const s=createSession(scenario,host);session.current=s;lock.current=true;setActive(scenario.id);setCleaning(false);setShowEvents(false);
    counter.current=0;setTaps(0);publish(s);
    const valid=()=>{if(session.current!==s)throw new Error("Run stopped");};
    const wait=<T,>(p:Promise<T>):Promise<T>=>{valid();return Promise.race([p,s.stop]);};
    const delay=(ms:number)=>wait(new Promise<void>(resolve=>{const timer=setTimeout(()=>{s.timers.delete(timer);resolve();},ms);s.timers.add(timer);}));
    const identifier=(id?:string)=>s.prefix+(id??String(++s.serial));
    const context:ScenarioContext={
      dialog:(options:DialogOptionsV2)=>{valid();const h=Burnt.showDialog({...options,id:identifier(options.id)});s.handles.push(h);return h;},
      toast:(options:ToastOptionsV2)=>{valid();const h=Burnt.showToast({...options,id:identifier(options.id)});s.handles.push(h);return h;},
      wait,delay,events:()=>s.result.events,
      check:(ok,label)=>{valid();record(s,(ok?"PASS · ":"FAIL · ")+label);if(!ok)throw new Error(label);},
      note:label=>{valid();record(s,label);},
      dismissAll:()=>wait(dismissAll()),
      openModal:()=>{valid();setHostReady(false);setHost("modal");},
      focusInput:async()=>{valid();input.current?.focus();for(let i=0;i<15&&!focus.current;i++)await delay(100);if(!focus.current)throw new Error("Test input did not receive focus");await delay(350);record(s,"PASS · Input focus before toast");},
      outsideTaps:()=>counter.current
    };
    const timeout=(scenario.timeout??45)*1000;
    s.deadline=setTimeout(()=>{if(session.current===s)void finish(s,"FAIL",undefined,"Timed out waiting for the expected event or user action.");},timeout);
    void (async()=>{
      try{
        await wait(dismissAll());valid();lock.current=false;
        await executeScenario(scenario.id,context);valid();
        if(s.deadline){clearTimeout(s.deadline);s.deadline=undefined;}
        if(scenario.manual){s.result.auto="PASS";publish(s);record(s,"Automated checks passed; visual observation still required.");}
        else await finish(s,"PASS");
      }catch(e){if(session.current!==s)return;const code=codeOf(e);const reason=code==="UNEXPECTED"?"Expected behavior or execution check failed; see checks and events.":code;log.error(scenario.title,e);await finish(s,"FAIL",undefined,reason);}
    })();
  }
  function manual(value:Observation){
    const s=session.current;if(!s||s.result.auto!=="PASS"||!s.scenario.manual)return;
    if(value==="PASS"&&s.scenario.counter){
      const noTerminal=s.result.events.every(e=>e.state!=="hidden"&&e.state!=="failed");
      if(counter.current<1||!noTerminal){record(s,"FAIL · Counter did not increase while toast remained active");void finish(s,"FAIL","FAIL");return;}
      record(s,"PASS · Outside taps: "+counter.current+"; no terminal event");
    }
    if(value==="PASS"&&s.scenario.keyboard&&!focus.current){record(s,"FAIL · Input focus lost");void finish(s,"FAIL","FAIL");return;}
    record(s,"Manual observation: "+value);void finish(s,"PASS",value);
  }
  function status(s:ScenarioDefinition){const r=results[s.id];return r?combinedStatus(r.auto,!!s.manual,r.manual):missingCapabilities(s,caps).length?"BLOCKED":"NOT RUN";}
  const total=allScenarios.length,pass=allScenarios.filter(s=>status(s)==="PASS").length,failed=allScenarios.filter(s=>status(s)==="FAIL").length;
  const blocked=allScenarios.filter(s=>status(s)==="BLOCKED").length;
  const busy=active!==null||cleaning;
  function pick(id:ScenarioId){if(busy)return;setSelected(id);setShowEvents(false);setHost("root");setHostReady(false);}
  function back(){if(busy)return;if(selected){setSelected(null);setHost("root");}else setCategory(null);}
  function resultPanel(s:ScenarioDefinition){
    const r=results[s.id];if(!r)return null;
    return <Section title="Actual result" subtitle={r.started+" · "+r.platform+" · "+r.host}>
      <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginVertical:8}}><Status value={status(s)}/><Text style={ui.detail}>{r.events.length} native events</Text></View>
      {s.manual&&<Text style={ui.detail}>Automated: {r.auto} · Observation: {r.manual??"Not recorded"}</Text>}
      {r.error&&<Text style={ui.errorText}>{r.error}</Text>}
      {r.checks.slice(-24).map((line,i)=><Text key={i} style={[ui.detail,{color:line.startsWith("FAIL")?palette.danger:line.startsWith("PASS")?palette.success:palette.muted}]}>{line}</Text>)}
      <Button title={showEvents?"Hide native event details":"Inspect "+r.events.length+" native events"} secondary onPress={()=>setShowEvents(v=>!v)}/>
      {showEvents&&<Text selectable style={ui.mono}>{JSON.stringify(r.events,null,2)}</Text>}
      {r.auto==="PASS"&&s.manual&&active===s.id&&<>
        <Text style={[ui.detail,{fontWeight:"700",marginTop:10}]}>Did the visual / interaction behavior match the expected result?</Text>
        <Button title="Observed PASS" onPress={()=>manual("PASS")}/>
        <Button title="Observed FAIL" secondary onPress={()=>manual("FAIL")}/>
      </>}
    </Section>;
  }
  function detail(s:ScenarioDefinition,inside:Host){
    const missing=missingCapabilities(s,caps);
    const requiredHost=s.host??"root",needsHost=requiredHost!=="root"&&inside!==requiredHost;
    return <>
      <Section title={s.title} subtitle={s.purpose}>
        <Status value={status(s)}/>
        <Text style={[ui.heading,{fontSize:14,marginTop:16}]}>Expected result</Text><Text style={ui.detail}>{s.expected}</Text>
        <Text style={[ui.heading,{fontSize:14,marginTop:12}]}>How to test</Text><Text style={ui.detail}>{s.instructions}</Text>
        <Text style={ui.detail}>{s.manual?"Automatic checks + manual observation":"Automatic event / result checks"} · {s.timeout??45}s run timeout</Text>
        {missing.length>0&&<Text style={ui.errorText}>Missing capabilities: {missing.join(", ")}</Text>}
      </Section>
      {s.keyboard&&inside==="root"&&<Section title="Test input" subtitle={focused?"Focused — keyboard visibility still requires visual check":"Not focused"}>
        <TextInput ref={input} placeholder="Synthetic input only" autoCapitalize="none" onFocus={()=>{focus.current=true;setFocused(true);}} onBlur={()=>{focus.current=false;setFocused(false);}} style={{backgroundColor:"#F8FAFC",borderWidth:1,borderColor:palette.line,borderRadius:10,minHeight:48,padding:12,color:palette.ink}}/>
      </Section>}
      {s.counter&&<Section title="Outside touch counter" subtitle="Tap while the persistent toast is visible."><Text style={{fontSize:32,fontWeight:"700",color:palette.ink}}>{taps}</Text><Button title="Increment counter" disabled={active!==s.id} onPress={()=>{counter.current++;setTaps(counter.current);}}/></Section>}
      <Section title="Run test" subtitle={inside==="root"?"Root host":inside==="modal"?"RN Modal host":"Nested RN Modal host"}>
        {needsHost?<Button title={inside==="modal"?"Open nested RN Modal":"Open RN Modal host"} disabled={busy||!!missing.length} onPress={()=>{setHostReady(false);setHost(inside==="modal"?"nested":"modal");}}/>:
          <Button title={active===s.id?"Test in progress":results[s.id]?"Run again":"Run test"} disabled={busy||!!missing.length||(inside!=="root"&&!hostReady)} onPress={()=>start(s)}/>}
        {busy&&<Button title="Stop / reset overlays" secondary disabled={cleaning} onPress={()=>void reset()}/>}
        {!busy&&inside!=="root"&&<Button title="Close test host" secondary onPress={()=>void reset(true)}/>}
      </Section>
      {resultPanel(s)}
    </>;
  }
  const modalHeader=(title:string)=><View style={{paddingHorizontal:16,paddingTop:12}}><Text style={ui.heading}>{title}</Text><Button title="Close host / reset" secondary disabled={cleaning} onPress={()=>void reset(true)}/></View>;
  return <SafeAreaView style={ui.screen}>
    <View style={{paddingHorizontal:16,paddingTop:8}}>
      <Text style={{fontSize:24,fontWeight:"800",color:palette.ink}}>Behavior Lab</Text>
      <Text style={ui.detail}>Native behavior & reliability testing</Text>
      <Button title={category?"‹ "+(selected?"Scenarios":"Categories"):"‹ Examples"} secondary disabled={busy} onPress={()=>category?back():void exit()}/>
    </View>
    <ErrorBanner error={log.latestError} onOpen={()=>{if(!busy){setCategory("diagnostics");setSelected(null);}}}/>
    <ScrollView keyboardShouldPersistTaps="always" contentContainerStyle={ui.content}>
      {!category&&<>
        <Section title="Session overview" subtitle="Results are local to this visit. No simulated passes.">
          <View style={{flexDirection:"row",justifyContent:"space-between",marginVertical:12}}>
            {[[pass,"Passed",palette.success],[failed,"Failed",palette.danger],[total,"Tests",palette.ink]].map(([n,label,color])=><View key={String(label)} style={{alignItems:"center",flex:1}}><Text style={{fontSize:26,fontWeight:"800",color:String(color)}}>{n}</Text><Text style={ui.detail}>{label}</Text></View>)}
          </View>
          <Text style={ui.detail}>{blocked} blocked · {total-pass-failed-blocked} not passed / failed yet</Text>
        </Section>
        {categories.map(c=><Pressable key={c.id} accessibilityRole="button" onPress={()=>{setCategory(c.id);setSelected(null);}} style={({pressed})=>[ui.card,{flexDirection:"row",alignItems:"center"},pressed&&{opacity:.7}]}>
          <View style={{backgroundColor:"#DBEAFE",padding:12,borderRadius:12,marginRight:12}}><Text style={{color:palette.primary,fontWeight:"800"}}>{c.number}</Text></View>
          <View style={{flex:1}}><Text style={{fontSize:16,fontWeight:"700",color:palette.ink}}>{c.title}</Text><Text style={ui.detail}>{c.subtitle}</Text>{c.id!=="diagnostics"&&<Text style={ui.detail}>{allScenarios.filter(s=>s.category===c.id&&status(s)==="PASS").length}/{allScenarios.filter(s=>s.category===c.id).length} passed</Text>}</View><Text style={{fontSize:24,color:palette.muted}}>›</Text>
        </Pressable>)}
      </>}
      {category==="diagnostics"&&<>
        <NativeStatus onRefresh={setCaps}/>
        <Section title="Test report" subtitle="Metadata only; no prompt values. Selectable JSON.">
          <Button title={showReport?"Hide report":"Show copyable report"} secondary onPress={()=>setShowReport(x=>!x)}/>
          {showReport&&<Text selectable style={ui.mono}>{JSON.stringify({platform:Platform.OS,capabilities:caps,results},null,2)}</Text>}
          <Button title="Reset overlays" secondary disabled={cleaning} onPress={()=>void reset()}/>
          <Button title="Clear test results" secondary disabled={busy} onPress={()=>{setResults({});log.clear();}}/>
        </Section><LogPanel log={log}/>
      </>}
      {category&&category!=="diagnostics"&&!scenario&&<>
        <Text style={ui.heading}>{categories.find(c=>c.id===category)?.title}</Text>
        {allScenarios.filter(s=>s.category===category).map(s=><Pressable key={s.id} accessibilityRole="button" onPress={()=>pick(s.id)} style={({pressed})=>[ui.card,pressed&&{opacity:.7}]}>
          <View style={{flexDirection:"row",justifyContent:"space-between",alignItems:"center"}}><Text style={[ui.heading,{fontSize:16,flex:1,marginRight:8}]}>{s.title}</Text><Status value={status(s)}/></View>
          <Text style={ui.detail}>{s.expected}</Text><Text style={{color:palette.primary,fontWeight:"700",marginTop:8}}>Open test →</Text>
        </Pressable>)}
      </>}
      {scenario&&host==="root"&&detail(scenario,"root")}
    </ScrollView>
    <Modal visible={host!=="root"} onShow={()=>{if(host==="modal")setHostReady(true);}} onRequestClose={()=>void reset(true)}>
      <SafeAreaView style={ui.screen}>{modalHeader("RN Modal host")}
        <ScrollView keyboardShouldPersistTaps="always" contentContainerStyle={ui.content}>{scenario&&host==="modal"&&detail(scenario,"modal")}</ScrollView>
        <Modal visible={host==="nested"} onShow={()=>setHostReady(true)} onRequestClose={()=>void reset(true)}>
          <SafeAreaView style={ui.screen}>{modalHeader("Nested RN Modal host")}
            <ScrollView keyboardShouldPersistTaps="always" contentContainerStyle={ui.content}>{scenario&&detail(scenario,"nested")}</ScrollView>
          </SafeAreaView>
        </Modal>
      </SafeAreaView>
    </Modal>
  </SafeAreaView>;
}
