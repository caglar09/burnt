import { invalid } from "./errors";
import { Rule, Dictionary, plain, object, oneOf, bool, number, string, nullable, bundledName, resourceName, color, width, insets, named } from "./validation";
import type { ThemeKind } from "./theme.types";
const spacing = number(0,512), positive = number(1,4096), opacity = number(0,1), border = number(0,32);
const alignment = oneOf("start","center","end");
const font: Rule = (v,p) => {
  const f = object({ios:object({family:bundledName},["family"]),android:object({resource:resourceName},["resource"]),fallback:oneOf("system")})(v,p) as Dictionary;
  if (!f.ios && !f.android) invalid(p);
  return f;
};
const text = object({font:nullable(font),fontSize:number(1,128),fontWeight:oneOf("normal","bold","100","200","300","400","500","600","700","800","900"),color,lineHeight:number(1,256),numberOfLines:number(0,100,true),alignment});
const asset: Rule = (v,p) => {
  const a = object({type:oneOf("asset"),ios:bundledName,android:resourceName,tint:color,size:number(1,512),mode:oneOf("template","original")},["type"])(v,p) as Dictionary;
  if (!a.ios && !a.android) invalid(p);
  return a;
};
export const iconRule: Rule = (v,p) => {
  const input = plain(v,p);
  switch (input.type) {
    case "none": return object({type:oneOf("none")},["type"])(v,p);
    case "asset": return asset(v,p);
    case "sfSymbol": return object({type:oneOf("sfSymbol"),name:bundledName,tint:color,size:number(1,512),fallback:asset},["type","name"])(v,p);
    default: return invalid(p + ".type");
  }
};
const surface = {backgroundColor:color,cornerRadius:spacing,padding:insets,borderColor:nullable(color),borderWidth:border};
const animation = object({duration:number(0,2000),transition:oneOf("fade","scale","slide","none"),reduceMotion:oneOf("system","always")});
const appearance = object({backgroundColor:color,borderColor:nullable(color),borderWidth:border,text});
const icon = {descriptor:nullable(iconRule),size:number(1,512),tint:color};
const dialog = object({
  surface:object({...surface,width,maxWidth:width,maxHeight:width}),
  backdrop:object({color,opacity}),
  layout:object({variant:oneOf("standard","watermark","leading"),spacing,scrollable:bool,alignment}),
  icon:object({...icon,placement:oneOf("top","watermark","leading"),opacity}),
  header:object({separator:object({visible:bool,color,width:border}),spacing}),
  typography:object({title:text,message:text,action:text,field:text,placeholder:text,error:text}),
  actions:object({layout:oneOf("auto","row","column"),gap:spacing,minHeight:number(44,512),radius:spacing,wrap:bool,appearances:named(appearance)}),
  fields:object({...surface,minHeight:number(44,512),textareaHeight:positive,validationMessage:string(2048)}),
  animation,
  accessibility:object({label:string(2048),identifier:string(256,true)}),
});
const toast = object({
  layout:object({variant:oneOf("pill","banner"),position:oneOf("top","bottom"),safeAreaOffset:spacing,width,maxWidth:width}),
  surface:object({...surface,shadow:object({color,opacity,radius:number(0,64),offsetX:number(0,64),offsetY:number(0,64)})}),
  typography:object({titleStyle:text,messageStyle:text,maxLines:number(1,100,true),wrap:bool,truncation:oneOf("tail","clip")}),
  icon:object(icon),
  interaction:object({tapToDismiss:bool,swipeToDismiss:bool,animation}),
  overlay:object({toastLayer:oneOf("aboveDialog","belowDialog")}),
});
export function validateTheme(kind: ThemeKind, value: unknown): Dictionary {
  if (kind !== "dialog" && kind !== "toast") invalid("kind");
  return (kind === "dialog" ? dialog : toast)(value, kind + ".theme") as Dictionary;
}
