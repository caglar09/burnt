import React,{useState} from "react";
import {Pressable,StyleSheet,Text,View} from "react-native";
import * as Burnt from "burnt";
import {inspectNativeTransport} from "./nativeDiagnostics";

export const palette={bg:"#F1F5F9",card:"#FFFFFF",ink:"#0F172A",muted:"#64748B",line:"#E2E8F0",primary:"#1D4ED8",danger:"#B91C1C",success:"#047857"};
export function ActionButton({title,onPress,disabled=false,secondary=false}:{title:string;onPress:()=>void;disabled?:boolean;secondary?:boolean}){
  return <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress}
    style={({pressed})=>[ui.action,secondary&&ui.secondary,disabled&&ui.disabled,pressed&&{opacity:0.8}]}>
    <Text style={[ui.actionText,secondary&&{color:palette.primary},disabled&&{color:palette.muted}]}>{title}</Text>
  </Pressable>;
}
export function Tabs<T extends string>({items,value,onChange}:{items:readonly T[];value:T;onChange:(v:T)=>void}){
  return <View style={ui.tabs}>{items.map(item=><Pressable key={item} accessibilityRole="tab" accessibilityState={{selected:value===item}} onPress={()=>onChange(item)}
    style={[ui.tab,value===item&&ui.activeTab]}><Text style={[ui.tabText,value===item&&{color:palette.primary,fontWeight:"700"}]}>{item}</Text></Pressable>)}</View>;
}
export function Section({title,subtitle,children}:{title:string;subtitle?:string;children:React.ReactNode}){
  return <View style={ui.card}><Text style={ui.heading}>{title}</Text>{subtitle&&<Text style={ui.detail}>{subtitle}</Text>}{children}</View>;
}
type LogEntry={id:number;time:string;level:"error"|"info";operation:string;message:string;code?:string;count:number};
let serial=0;
function describeError(error:unknown){
  const e=error as {code?:unknown;message?:unknown}|null;
  const code=typeof e?.code==="string"&&/^ERR_[A-Z_]{1,64}$/.test(e.code)?e.code:"UNEXPECTED";
  // Example payloads are synthetic, but never record arbitrary error text from unknown sources.
  const message=error instanceof Burnt.BurntError?error.message:
    code==="ERR_HOST_UNAVAILABLE"?"No active native window / Activity, or the host was lost.":
    code==="ERR_UNSUPPORTED_CAPABILITY"?"Native binary or event transport does not expose the required v2 capability.":
    code==="ERR_QUEUE_FULL"?"Native or JS queue reached its configured capacity.":
    code==="ERR_DIALOG_ACTIVE"?"A dialog is active and this request cannot be admitted.":
    code==="ERR_NOT_SHOWN"?"The request ended before presentation; inspect the terminal event.":
    code==="ERR_NATIVE_PROTOCOL"?"Native event or subscription failed protocol validation.":
    code==="ERR_INVALID_OPTIONS"?"Native validation rejected the request.":
    "Unexpected native/JS error. Inspect Metro, Xcode or Logcat for the underlying exception.";
  return {code,message};
}
export function useLabLog(){
  const [entries,setEntries]=useState<LogEntry[]>([]);
  function add(level:LogEntry["level"],operation:string,message:string,code?:string){
    const time=new Date().toLocaleTimeString(),id=++serial;
    setEntries(old=>{
      const last=old[0];
      if(last&&last.level===level&&last.operation===operation&&last.code===code&&last.message===message)
        return [{...last,time,count:last.count+1},...old.slice(1)];
      return [{id,time,level,operation,message,code,count:1},...old.slice(0,79)];
    });
  }
  return {entries,latestError:entries.find(x=>x.level==="error"),errorCount:entries.filter(x=>x.level==="error").reduce((n,x)=>n+x.count,0),
    info:(operation:string,message:string)=>add("info",operation,message),
    error:(operation:string,error:unknown)=>{const e=describeError(error);add("error",operation,e.message,e.code);},
    clear:()=>setEntries([])};
}
export function ErrorBanner({error,onOpen}:{error?:LogEntry;onOpen?:()=>void}){
  if(!error)return null;
  return <Pressable onPress={onOpen} disabled={!onOpen} style={ui.errorBanner} accessibilityRole={onOpen?"button":undefined}>
    <Text style={ui.errorTitle}>{error.code} · {error.operation}{error.count>1?" ×"+error.count:""}</Text>
    <Text style={ui.errorText}>{error.message}</Text>
    {onOpen&&<Text style={ui.errorTitle}>Open diagnostics →</Text>}
  </Pressable>;
}
export function LogPanel({log}:{log:ReturnType<typeof useLabLog>}){
  const [filter,setFilter]=useState<"All"|"Errors"|"Events">("All");
  const [showExport,setShowExport]=useState(false);
  const shown=log.entries.filter(x=>filter==="All"||(filter==="Errors"?x.level==="error":x.level==="info"));
  return <Section title="Diagnostics history" subtitle={log.errorCount+" errors · newest first · no prompt values"}>
    <Tabs items={["All","Errors","Events"] as const} value={filter} onChange={setFilter}/>
    <ActionButton title="Clear history" secondary onPress={log.clear}/>
    <ActionButton title={showExport?"Hide copyable report":"Show copyable report"} secondary onPress={()=>setShowExport(x=>!x)}/>
    {showExport&&<Text selectable style={ui.mono}>{JSON.stringify(shown,null,2)}</Text>}
    {shown.length===0&&<Text style={ui.detail}>No matching events.</Text>}
    {shown.map(e=><View key={e.id} style={[ui.entry,e.level==="error"&&{borderLeftColor:palette.danger}]}>
      <Text style={ui.detail}>{e.time} · {e.level.toUpperCase()}{e.count>1?" ×"+e.count:""}</Text>
      <Text style={[ui.entryTitle,e.level==="error"&&{color:palette.danger}]}>{e.operation}{e.code?" · "+e.code:""}</Text>
      <Text selectable style={ui.detail}>{e.message}</Text>
    </View>)}
  </Section>;
}
export function NativeStatus({onRefresh}:{onRefresh?:(caps:Burnt.Capabilities)=>void}){
  const [report,setReport]=useState(inspectNativeTransport),[details,setDetails]=useState(false);
  const c=report.capabilities,ready=c.dialogHandles&&c.dialogTheming&&c.toastBanner;
  function refresh(){const next=inspectNativeTransport();setReport(next);onRefresh?.(next.capabilities);}
  return <Section title="Native connection" subtitle="Actual binary, not simulated flags">
    <View style={[ui.status,{backgroundColor:ready?"#D1FAE5":"#FEE2E2"}]}>
      <Text style={{fontWeight:"700",color:ready?palette.success:palette.danger}}>{ready?"V2 READY":c.nativeAvailable?"V2 BLOCKED":"NATIVE MODULE MISSING"}</Text>
      <Text style={ui.detail}>API {c.apiVersion??"—"} · Schema {c.schemaVersion??"—"} · {report.eventTransport}</Text>
    </View>
    {!ready&&<Text style={ui.detail}>{!c.nativeAvailable?"Install and rebuild the local native app (not Expo Go).":c.apiVersion===null?"No readable v2 descriptor. Rebuild local native code; stop remote JS debugging.":"Check missing v2 methods or event transport below."}</Text>}
    <Text style={ui.detail}>Capability source: {report.source}</Text>
    <ActionButton title="Refresh native status" onPress={refresh}/>
    <ActionButton title={details?"Hide method details":"Inspect native methods / JSON"} secondary onPress={()=>setDetails(x=>!x)}/>
    {details&&<><Text selectable style={ui.mono}>{JSON.stringify(report,null,2)}</Text></>}
  </Section>;
}
export const ui=StyleSheet.create({
  screen:{flex:1,backgroundColor:palette.bg},content:{padding:16,paddingBottom:36},
  card:{backgroundColor:palette.card,borderRadius:16,borderWidth:1,borderColor:palette.line,padding:16,marginBottom:12},
  heading:{fontSize:18,fontWeight:"700",color:palette.ink,marginBottom:4},
  detail:{fontSize:13,color:palette.muted,lineHeight:19,marginVertical:3},
  action:{backgroundColor:palette.primary,borderRadius:10,minHeight:44,padding:12,justifyContent:"center",alignItems:"center",marginVertical:4},
  actionText:{color:"#FFFFFF",fontSize:14,fontWeight:"600",textAlign:"center"},
  secondary:{backgroundColor:"#EFF6FF",borderWidth:1,borderColor:"#BFDBFE"},
  disabled:{backgroundColor:"#E2E8F0",borderColor:"#E2E8F0"},
  tabs:{flexDirection:"row",backgroundColor:"#E2E8F0",padding:4,borderRadius:12,marginVertical:8},
  tab:{flex:1,alignItems:"center",justifyContent:"center",paddingVertical:10,paddingHorizontal:2,borderRadius:9},
  activeTab:{backgroundColor:"#FFFFFF"},tabText:{fontSize:13,color:palette.muted,textAlign:"center"},
  status:{padding:12,borderRadius:12,marginVertical:8},errorBanner:{backgroundColor:"#FEF2F2",borderColor:"#FECACA",borderWidth:1,borderRadius:12,padding:10,marginHorizontal:12,marginVertical:4},
  errorTitle:{color:palette.danger,fontWeight:"700",fontSize:13},errorText:{color:"#991B1B",fontSize:12,lineHeight:17,marginTop:4},
  entry:{borderLeftWidth:3,borderLeftColor:"#60A5FA",backgroundColor:"#F8FAFC",padding:10,marginTop:8,borderRadius:8},entryTitle:{fontSize:13,fontWeight:"700",color:palette.ink},
  mono:{fontSize:12,color:palette.ink,backgroundColor:"#F8FAFC",padding:10,borderRadius:8,marginTop:8},
});
