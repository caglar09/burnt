import { BurntError, invalid } from "./errors";
import { array, bool, Dictionary, freeze, identifier, nullable, number, object, oneOf, string } from "./validation";
import { iconRule, validateTheme } from "./theme.schema";
import { resolveTheme } from "./theme";
import { SCHEMA_VERSION, OVERLAY_LIMITS } from "./api.types";
import type { DialogOptionsV2, ToastOptionsV2, ToastPatch, OverlayEnvelope } from "./api.types";
import type { ThemeKind, ThemeSelection } from "./theme.types";
const label = string(2048), title = string(2048,true), message = string(16384), testID = string(256,true);
const haptic = oneOf("success","warning","error","none"), lifecycle = oneOf("dismiss","resume");
const elements = {title:testID,message:testID,icon:testID,content:testID};
const dialogElements = {...elements,backdrop:testID,scrollContainer:testID,separator:testID,watermark:testID};
const common = {id:identifier,testID,testIDPrefix:testID,accessibilityLabel:label,lifecycle};
function resolveTestIDs(input:Dictionary,kind:ThemeKind):Dictionary {
  const prefix=input.testIDPrefix as string|undefined;
  const {testIDPrefix,...out}=input;
  const used=new Set<string>();
  const resolve=(obj:Dictionary,base:string|undefined,keys:string[],path:string):Dictionary=>{
    const result={...obj};
    const root=obj.testID ?? base;
    const ids={...(obj.testIDs as Dictionary|undefined)};
    if(base) for(const key of keys) if(ids[key]===undefined) ids[key]=base+"."+key;
    const add=(value:unknown)=>{
      if(value===undefined)return;
      const id=testID(value,path) as string;
      if(used.has(id))invalid(path+".duplicateTestID");
      used.add(id);
    };
    add(root);Object.values(ids).forEach(add);
    if(root!==undefined)result.testID=root;
    if(Object.keys(ids).length)result.testIDs=ids;
    return result;
  };
  const result=resolve(out,prefix,Object.keys(kind==="dialog"?dialogElements:elements),kind);
  if(kind==="dialog"){
    for(const [key,singular,parts] of [["actions","action",["loadingIndicator"]],["fields","field",["label","error"]]] as const){
      result[key]=((out[key]??[]) as Dictionary[]).map(item=>resolve(item,prefix?prefix+"."+singular+"."+item.id:undefined,[...parts],kind+"."+key));
    }
  }
  return result;
}
const selection = (kind: ThemeKind) => ({themeId:nullable(identifier),theme:(v:unknown) => validateTheme(kind,v)});
const action = object({id:identifier,title,role:oneOf("default","cancel","destructive"),appearance:identifier,style:oneOf("default","cancel","destructive","warning"),testID,testIDs:object({loadingIndicator:testID}),accessibilityLabel:label,disabled:bool,loading:bool,validatesFields:bool},["id","title"]);
const field = object({id:identifier,type:oneOf("text","textarea"),value:string(16384),placeholder:label,label,required:bool,maxLength:number(1,16384,true),keyboardType:oneOf("default","email-address","numeric","decimal-pad","phone-pad","url"),autoCapitalize:oneOf("none","sentences","words","characters"),validationMessage:label,testID,testIDs:object({label:testID,error:testID}),accessibilityLabel:label},["id","type"]);
const dialogRule = object({...common,...selection("dialog"),testIDs:object(dialogElements),title:nullable(label),message:nullable(message),icon:(v,p) => typeof v === "string" ? oneOf("none","info","success","warning","error")(v,p) : iconRule(v,p),actions:array(action,1,16),fields:array(field,0,16),dismissOnBack:bool,dismissOnBackdrop:bool,queuePolicy:oneOf("enqueue","replace","reject")},["actions"]);
const patchFields = {title,message,duration:number(0,OVERLAY_LIMITS.toastMaxDurationSeconds),icon:iconRule,haptic,testID,testIDs:object(elements),accessibilityLabel:label};
const toastRule = object({...common,...selection("toast"),...patchFields,layout:oneOf("pill","banner")},["title"]);
const patchRule = object(patchFields);
function unique(items: Dictionary[], path: string) {
  if (new Set(items.map(x=>x.id)).size !== items.length) invalid(path);
}
// UTF-16 code units; never cut a surrogate pair at the boundary.
export function truncateUtf16(value: string, limit: number): string {
  if (value.length <= limit) return value;
  let end = limit;
  if (end > 0 && /[\uD800-\uDBFF]/.test(value.charAt(end-1)) && /[\uDC00-\uDFFF]/.test(value.charAt(end))) end--;
  return value.slice(0,end);
}
function envelope<K extends ThemeKind>(kind: K, input: Dictionary, instanceId: string, fallbackId: string): OverlayEnvelope<K> {
  identifier(instanceId,"instanceId"); identifier(fallbackId,"id");
  const {id = fallbackId,themeId,theme,...options} = input;
  const resolved = resolveTheme(kind,{themeId,theme} as ThemeSelection<K>);
  return freeze({schemaVersion:SCHEMA_VERSION,kind,id:id as string,instanceId,options,theme:resolved});
}
export function normalizeDialog(options: DialogOptionsV2, instanceId: string, fallbackId: string): OverlayEnvelope<"dialog"> {
  const input = resolveTestIDs(dialogRule(options,"dialog") as Dictionary,"dialog");
  if (![input.title,input.message].some(x=>typeof x==="string" && x.trim())) invalid("dialog.titleOrMessage");
  const actions = input.actions as Dictionary[], fields = (input.fields ?? []) as Dictionary[];
  unique(actions,"dialog.actions"); unique(fields,"dialog.fields");
  const normalized = actions.map(a => {
    const legacyRole = a.style === "cancel" || a.style === "destructive" ? a.style : "default";
    const role = a.role ?? legacyRole;
    return {...a,role,appearance:a.appearance ?? a.style ?? role,disabled:a.disabled ?? false,loading:a.loading ?? false,validatesFields:a.validatesFields ?? (role !== "cancel")};
  });
  const result = envelope("dialog",{dismissOnBack:true,dismissOnBackdrop:false,queuePolicy:"enqueue",lifecycle:"dismiss",...input,actions:normalized,fields:fields.map(f=>({...f,value:f.maxLength===undefined ? f.value ?? "" : truncateUtf16((f.value ?? "") as string,f.maxLength as number),required:f.required ?? false}))},instanceId,fallbackId);
  const appearances = result.theme.actions?.appearances ?? {};
  for (const a of normalized) if (!Object.prototype.hasOwnProperty.call(appearances,a.appearance as string)) throw new BurntError("ERR_INVALID_OPTIONS","Unknown action appearance.");
  return result;
}
export function normalizeToast(options: ToastOptionsV2, instanceId: string, fallbackId: string): OverlayEnvelope<"toast"> {
  const input = resolveTestIDs(toastRule(options,"toast") as Dictionary,"toast");
  const result = envelope("toast",{duration:OVERLAY_LIMITS.toastDefaultDurationSeconds,haptic:"none",lifecycle:"dismiss",...input},instanceId,fallbackId);
  return freeze({...result,options:{...result.options,layout:input.layout ?? result.theme.layout?.variant ?? "banner"}});
}
export function normalizeToastPatch(patch: ToastPatch): Dictionary {
  const value = patchRule(patch,"toast.patch") as Dictionary;
  if (!Object.keys(value).length) invalid("toast.patch");
  return freeze(value);
}
