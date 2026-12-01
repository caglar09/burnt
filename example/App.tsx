import React, {useState} from "react";
import {Button,SafeAreaView,ScrollView,Text,View} from "react-native";
import {Toaster} from "burnt/web";
import * as Burnt from "burnt";
import ThemeLab from "./ThemeLab";
import LegacyExamples from "./LegacyExamples";
import OverlayExamples from "./OverlayExamples";

type Page = "home" | "theme" | "legacy" | "overlay";
export default function App(){
  const [page,setPage]=useState<Page>("home");
  const [caps,setCaps]=useState(()=>Burnt.getCapabilities());
  const back=()=>setPage("home");
  return <><View style={{flex:1}}>
    {page==="theme"?<ThemeLab onExit={back}/>:page==="legacy"?<LegacyExamples onExit={back}/>:page==="overlay"?<OverlayExamples onExit={back}/>:<SafeAreaView style={{flex:1}}><ScrollView contentContainerStyle={{padding:20}}>
      <Text style={{fontSize:28,fontWeight:"bold",marginBottom:12}}>Burnt Examples</Text>
      <Text>Local Burnt source · existing project dependencies</Text>
      <Button title="Open Theme Lab" onPress={()=>setPage("theme")}/>
      <Button title="Overlay / lifecycle / queue examples" onPress={()=>setPage("overlay")}/>
      <Button title="Legacy API examples" onPress={()=>setPage("legacy")}/>
      <Button title="Refresh native capabilities" onPress={()=>setCaps(Burnt.getCapabilities())}/>
      <Text selectable>{JSON.stringify(caps,null,2)}</Text>
      <Text>Custom examples require native v2 capabilities. Rebuild native code when it changes. Web retains legacy paths.</Text>
    </ScrollView></SafeAreaView>}
  </View><Toaster theme="light"/></>;
}
