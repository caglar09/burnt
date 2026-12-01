import * as Burnt from "burnt";
import type { BurntDialogTheme, BurntToastTheme, DeepPartial, DialogOptionsV2, ToastOptionsV2, ThemeSelection } from "burnt";

export type LabSettings = {
  variant:"standard"|"watermark"|"leading"; toastVariant:"banner"|"pill";
  color:string; dark:boolean; radius:number; fontSize:number; customFont:boolean;
  icon:"none"|"symbol"|"asset"|"missing"; position:"top"|"bottom";
  layer:"aboveDialog"|"belowDialog"; animation:"fade"|"scale"|"slide"|"none";
  reduced:boolean; tap:boolean; swipe:boolean; separator:boolean; scope:"global"|"named"|"call";
  lifecycle:"dismiss"|"resume"; queuePolicy:"enqueue"|"replace"|"reject"; duration:number; scrollable:boolean; maxHeight:"50%"|"70%"|"90%"|"full";
};
export const initialSettings:LabSettings={
  variant:"standard",toastVariant:"banner",color:"#2563EB",dark:false,radius:20,fontSize:20,
  customFont:false,icon:"symbol",position:"top",layer:"aboveDialog",animation:"fade",reduced:false,
  tap:true,swipe:true,separator:false,scope:"call",lifecycle:"dismiss",queuePolicy:"enqueue",duration:5,scrollable:true,maxHeight:"90%",
};
export const labFont={ios:{family:"ABeeZee-Regular"},android:{resource:"burnt_lab_font"},fallback:"system" as const};
export const labAsset={type:"asset" as const,ios:"burnt_lab_mark",android:"burnt_lab_mark",mode:"original" as const};
export function themes(settings:LabSettings):{dialog:DeepPartial<BurntDialogTheme>;toast:DeepPartial<BurntToastTheme>}{
  const s=settings;
  const foreground=s.dark?"#F9FAFB":"#111827", secondary=s.dark?"#D1D5DB":"#374151";
  const font=s.customFont?labFont:null;
  const descriptor:Burnt.BurntIcon=s.icon==="none"?{type:"none"}:s.icon==="asset"?labAsset:s.icon==="missing"?{type:"asset",ios:"burnt_lab_missing",android:"burnt_lab_missing"}:{type:"sfSymbol",name:"checkmark.circle.fill",fallback:labAsset};
  const animation={duration:180,transition:s.animation,reduceMotion:s.reduced?"always" as const:"system" as const};
  return {
    dialog:{
      surface:{backgroundColor:s.dark?"#1F2937":"#FFFFFF",cornerRadius:s.radius,borderColor:s.color,borderWidth:1,width:"90%",maxWidth:440,maxHeight:s.maxHeight},
      backdrop:{color:"#000000",opacity:.45},
      layout:{variant:s.variant,spacing:12,scrollable:s.scrollable},
      icon:{descriptor,tint:s.color,size:s.variant==="watermark"?96:36,opacity:s.variant==="watermark"?.16:1},
      header:{separator:{visible:s.separator,color:s.color,width:1}},
      typography:{
        title:{font,fontSize:s.fontSize,color:foreground,fontWeight:"600"},
        message:{font,fontSize:Math.max(12,s.fontSize-4),color:secondary},
        action:{font},field:{font,color:foreground},placeholder:{color:secondary},
      },
      fields:{backgroundColor:s.dark?"#374151":"#F9FAFB",borderColor:s.color,borderWidth:1},
      actions:{appearances:{accent:{backgroundColor:s.color,text:{color:"#FFFFFF"}},cancel:{backgroundColor:s.dark?"#374151":"#F3F4F6",text:{color:foreground}}}},
      animation,
    },
    toast:{
      layout:{variant:s.toastVariant,position:s.position,width:"90%",maxWidth:420,safeAreaOffset:12},
      surface:{backgroundColor:s.color,cornerRadius:s.radius,padding:12,shadow:{color:"#000000",opacity:.2,radius:8,offsetX:0,offsetY:3}},
      typography:{titleStyle:{font,fontSize:Math.max(14,s.fontSize-2),color:"#FFFFFF"},messageStyle:{font,color:"#FFFFFF"},maxLines:3,wrap:true},
      icon:{descriptor,tint:"#FFFFFF",size:28},
      interaction:{tapToDismiss:s.tap,swipeToDismiss:s.swipe,animation},
      overlay:{toastLayer:s.layer},
    },
  };
}
export async function prepareThemes(settings:LabSettings):Promise<{dialog:ThemeSelection<"dialog">;toast:ThemeSelection<"toast">}>{
  const theme=themes(settings);
  // Fixture owns its isolated registry; clear the previous scope explicitly.
  await Burnt.configure({dialog:{theme:null,themeId:null},toast:{theme:null,themeId:null}});
  if(settings.scope==="global"){
    await Burnt.configure({dialog:{theme:theme.dialog},toast:{theme:theme.toast}});
    return {dialog:{},toast:{}};
  }
  if(settings.scope==="named"){
    await Burnt.registerTheme("dialog","lab-dialog",theme.dialog);
    await Burnt.registerTheme("toast","lab-toast",theme.toast);
    return {dialog:{themeId:"lab-dialog"},toast:{themeId:"lab-toast"}};
  }
  return {dialog:{theme:theme.dialog},toast:{theme:theme.toast}};
}
export type DialogScenario="standard"|"message-only"|"four-actions"|"prompt"|"long"|"localized"|"long-prompt"|"all-keyboards"|"long-textarea"|"required-last"|"fixed-chrome-stress";
export function dialogExample(s:LabSettings,selection:ThemeSelection<"dialog">,scenario:DialogScenario):DialogOptionsV2{
  const base:DialogOptionsV2={
    ...selection,title:"Confirmation",message:"A generic native dialog. No React view is mounted inside it.",
    actions:[{id:"cancel",title:"Cancel",role:"cancel",testID:"lab-cancel"},{id:"ok",title:"Continue",appearance:"accent",testID:"lab-ok"}],
    lifecycle:s.lifecycle,queuePolicy:s.queuePolicy,dismissOnBackdrop:true,dismissOnBack:true,testID:"lab-dialog",accessibilityLabel:"Theme Lab dialog",
  };
  if(scenario==="message-only")return {...base,title:null,message:"This dialog has no title."};
  if(scenario==="long")return {...base,title:"Long content",message:Array.from({length:25},(_,i)=>`Paragraph ${i+1}/25 — Native wrapping and scrolling.\n`).join("\n")+"END OF CONTENT — all 25 paragraphs visible when scrolled."};
  if(scenario==="localized")return {...base,title:"Örnek / مثال",message:"Çok dilli metin · مرحبًا بالعالم · 日本語",actions:[{id:"cancel",title:"Vazgeç",role:"cancel"},{id:"ok",title:"Devam et",appearance:"accent"}]};
  if(scenario==="four-actions")return {...base,actions:[
    {id:"cancel",title:"Cancel",role:"cancel"},{id:"ok",title:"Long localized confirmation label",appearance:"accent"},
    {id:"loading",title:"Loading",loading:true},{id:"disabled",title:"Disabled",disabled:true},
  ]};
  if(scenario==="fixed-chrome-stress")return {...base,title:"Constrained header / footer",message:"On small heights, the entire card must scroll so all eight actions remain reachable.",actions:[{id:"cancel",title:"Cancel",role:"cancel"},...Array.from({length:7},(_,i)=>({id:"action-"+(i+1),title:"Action "+(i+1)+" — long localized label",appearance:"accent"}))]};
  if(scenario==="long-prompt")return {...base,title:"Long form — 12 fields",
    message:"Scroll the body through every field. The title and actions stay fixed when space permits.",
    fields:Array.from({length:12},(_,i)=>({id:"field-"+(i+1),type:i%3===2?"textarea" as const:"text" as const,label:"Field "+(i+1)+" / 12",placeholder:i===11?"LAST FIELD — type here":"Sample value",maxLength:240,testID:"lab-long-field-"+(i+1)}))};
  if(scenario==="all-keyboards")return {...base,title:"Keyboard types",
    message:"Focus each field without hiding the keyboard. Scroll to the final URL field.",
    fields:(["default","email-address","numeric","decimal-pad","phone-pad","url"] as const).map((keyboardType,i)=>({id:"keyboard-"+i,type:"text" as const,label:keyboardType,keyboardType,placeholder:"Sample "+keyboardType,autoCapitalize:"none",testID:"lab-keyboard-"+i}))};
  if(scenario==="long-textarea")return {...base,title:"Textarea — nested scrolling",
    message:"Scroll inside the prefilled textarea, then scroll outside it to reach the final field and actions.",
    fields:[{id:"long-note",type:"textarea",label:"Scrollable textarea",value:Array.from({length:40},(_,i)=>"Line "+(i+1)+" / 40").join("\n")+"\nEND OF TEXTAREA",maxLength:4000,testID:"lab-long-textarea"},
      {id:"last",type:"text",label:"Field after textarea",placeholder:"Reach this field",testID:"lab-after-textarea"}]};
  if(scenario==="required-last")return {...base,title:"Validation & scroll",
    message:"Scroll to field 10, then tap fixed Continue. The first invalid field and inline message should become visible.",
    fields:Array.from({length:10},(_,i)=>({id:"required-"+i,type:i%3===2?"textarea" as const:"text" as const,label:"Field "+(i+1),value:i===0?"":"Sample",required:i===0,validationMessage:"Field 1 is required — scroll back to this message.",testID:"lab-required-"+i}))};
  if(scenario==="prompt")return {...base,title:"Synthetic input",message:"Type test values, press Home and return if resume is enabled.",
    fields:[{id:"name",type:"text",label:"Name",placeholder:"Required",required:true,maxLength:12,validationMessage:"Enter a sample name.",keyboardType:"default",autoCapitalize:"words",testID:"lab-name"},
      {id:"note",type:"textarea",label:"Note",placeholder:"Optional / emoji",maxLength:80,testID:"lab-note"},
      {id:"email",type:"text",label:"Email",placeholder:"Synthetic email",keyboardType:"email-address",autoCapitalize:"none",maxLength:80,testID:"lab-email"}]};
  return base;
}
export function toastExample(s:LabSettings,selection:ThemeSelection<"toast">,id?:string):ToastOptionsV2{
  return {...selection,id,title:"Native notification",message:"A bounded, multiline sample message.",layout:s.toastVariant,duration:s.duration,lifecycle:s.lifecycle,haptic:"success",testID:"lab-toast",accessibilityLabel:"Theme Lab notification"};
}
