import React,{useState} from "react";
import {Platform,Pressable,SafeAreaView,ScrollView,StatusBar,Text,View} from "react-native";
import ThemeLab from "./ThemeLab";
import LegacyExamples from "./LegacyExamples";
import OverlayExamples from "./OverlayExamples";
import AutoSuite from "./AutoSuite";
import {NativeStatus,palette,ui} from "./LabUI";
// Android draws edge to edge and SafeAreaView only insets on iOS.
const systemBars=Platform.OS==="android"?{paddingTop:StatusBar.currentHeight,paddingBottom:48,backgroundColor:palette.bg}:null;
type Page="home"|"theme"|"legacy"|"overlay"|"auto";
const destinations:Array<{page:Page;number:string;title:string;subtitle:string}>=[
  {page:"theme",number:"01",title:"Theme Lab",subtitle:"Customize dialogs and toasts, preview and inspect errors."},
  {page:"overlay",number:"02",title:"Behavior Lab",subtitle:"Guided native tests · queue, focus, layers, lifecycle and diagnostics."},
  {page:"legacy",number:"03",title:"Legacy API",subtitle:"Original alerts, toasts, confirm, prompt and modal regression."},
  {page:"auto",number:"04",title:"Auto Suite",subtitle:"One-tap checks for queue, expiry, replace and dialogs, plus tap and rotation cases."},
];
export default function App(){
  const [page,setPage]=useState<Page>("home");
  const back=()=>setPage("home");
  return <><StatusBar barStyle="dark-content"/><View style={[{flex:1},systemBars]}>
    {page==="theme"?<ThemeLab onExit={back}/>:page==="legacy"?<LegacyExamples onExit={back}/>:page==="overlay"?<OverlayExamples onExit={back}/>:page==="auto"?<AutoSuite onExit={back}/>:<SafeAreaView style={ui.screen}><ScrollView contentContainerStyle={ui.content}>
      <View style={{backgroundColor:"#172554",padding:20,borderRadius:20,marginBottom:16}}>
        <Text style={{fontSize:12,color:"#BFDBFE",fontWeight:"700",letterSpacing:2}}>DEVELOPER PLAYGROUND</Text>
        <Text style={{fontSize:30,fontWeight:"800",color:"#FFFFFF",marginTop:8}}>Burnt</Text>
        <Text style={{color:"#DBEAFE",marginTop:6}}>Native overlays · local source · QA lab</Text>
      </View>
      <NativeStatus/>
      <Text style={[ui.heading,{marginBottom:12}]}>Test suites</Text>
      {destinations.map(item=><Pressable accessibilityRole="button" key={item.page} onPress={()=>setPage(item.page)} style={({pressed})=>[ui.card,{flexDirection:"row",alignItems:"center"},pressed&&{opacity:0.7}]}>
        <View style={{backgroundColor:"#DBEAFE",borderRadius:12,padding:12,marginRight:12}}><Text style={{fontSize:16,fontWeight:"800",color:palette.primary}}>{item.number}</Text></View>
        <View style={{flex:1}}><Text style={{fontSize:17,fontWeight:"700",color:palette.ink}}>{item.title}</Text><Text style={ui.detail}>{item.subtitle}</Text></View>
        <Text style={{fontSize:24,color:palette.muted}}>›</Text>
      </Pressable>)}
    </ScrollView></SafeAreaView>}
  </View></>;
}
