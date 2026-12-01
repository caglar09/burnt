import { ThemeRegistry } from "../v2/theme";
import { normalizeDialog, normalizeToast, normalizeToastPatch, truncateUtf16 } from "../v2/descriptor";
import { merge } from "../v2/validation";

describe("v2 theme registry",()=>{
  it("merges defaults, global, named and per-call in order and freezes isolated snapshots",async()=>{
    const registry=new ThemeRegistry();
    const original={surface:{cornerRadius:20,backgroundColor:"#123456"},typography:{title:{fontSize:22}}};
    await registry.configure({dialog:{theme:original}});
    await registry.register("dialog","custom",{surface:{cornerRadius:28},typography:{title:{fontWeight:"700"}}});
    await registry.configure({dialog:{themeId:"custom"}});
    const first=registry.resolve("dialog",{theme:{surface:{cornerRadius:32}}});
    expect(first.surface).toMatchObject({cornerRadius:32,backgroundColor:"#123456",padding:20});
    expect(first.typography?.title).toMatchObject({fontSize:22,fontWeight:"700"});
    expect(Object.isFrozen(first.surface)).toBe(true);
    original.surface.backgroundColor="#FFFFFF";
    await registry.register("dialog","custom",{surface:{cornerRadius:40}});
    expect(registry.resolve("dialog").surface?.cornerRadius).toBe(40);
    expect(first.surface?.cornerRadius).toBe(32);
    expect(first.surface?.backgroundColor).toBe("#123456");
  });
  it("supports explicit null reset and omits undefined",async()=>{
    const registry=new ThemeRegistry();
    await registry.register("dialog","custom",{surface:{cornerRadius:25}});
    await registry.configure({dialog:{themeId:"custom",theme:{surface:{cornerRadius:30,borderColor:"#010203"}}}});
    expect(registry.resolve("dialog",{themeId:null,theme:{surface:{cornerRadius:undefined,borderColor:null}}}).surface).toMatchObject({cornerRadius:30,borderColor:null});
    await registry.configure({dialog:{themeId:null,theme:null}});
    expect(registry.resolve("dialog").surface?.cornerRadius).toBe(16);
  });
  it("rejects an invalid config atomically, including unknown named theme",async()=>{
    const registry=new ThemeRegistry();
    await expect(registry.configure({dialog:{theme:{surface:{cornerRadius:30}}},toast:{themeId:"missing"}})).rejects.toMatchObject({code:"ERR_UNKNOWN_THEME"});
    expect(registry.resolve("dialog").surface?.cornerRadius).toBe(16);
  });
  it("replaces discriminated icons rather than mixing their fields",async()=>{
    const registry=new ThemeRegistry();
    await registry.configure({dialog:{theme:{icon:{descriptor:{type:"sfSymbol",name:"checkmark",fallback:{type:"asset",android:"ic_check"}}}}}});
    await registry.configure({dialog:{theme:{icon:{descriptor:{type:"asset",ios:"Icon"}}}}});
    expect(registry.resolve("dialog").icon?.descriptor).toEqual({type:"asset",ios:"Icon"});
    expect(registry.resolve("dialog",{theme:{icon:{descriptor:{type:"none"}}}}).icon?.descriptor).toEqual({type:"none"});
  });
  it("rejects unknown keys, invalid units, remote assets, non-plain objects and prototype pollution",async()=>{
    const registry=new ThemeRegistry();
    for(const theme of [
      {surface:{cornerRadius:-1}}, {surface:{width:"101%"}}, {backdrop:{opacity:NaN}},
      {surface:{backgroundColor:"red"}}, {surface:{padding:null}}, {unexpected:true},
      {icon:{descriptor:{type:"asset",ios:"https://example.com/icon.png"}}},
      {typography:{title:{font:{android:{resource:"bad-name"}}}}},
      JSON.parse('{"surface":{"__proto__":{"polluted":true}}}'),
      {surface:new Date()},
      {surface:{get padding(){throw new Error("should not invoke");}}},
    ]) await expect(registry.register("dialog","bad",theme as any)).rejects.toMatchObject({code:"ERR_INVALID_OPTIONS"});
    expect(({} as any).polluted).toBeUndefined();
    await expect(registry.register("dialog","valid",{surface:{backgroundColor:"#ab1234ff",width:"50.50%"}})).resolves.toBeUndefined();
    expect(registry.resolve("dialog",{themeId:"valid"}).surface).toMatchObject({backgroundColor:"#AB1234FF",width:"50.5%"});
  });
  it("replaces arrays rather than concatenating",()=>expect(merge({a:[1,2]},{a:[3]})).toEqual({a:[3]}));
});
describe("v2 descriptor contract",()=>{
  it("matches the shared dialog fixture and preserves role/appearance and UTF-16 boundaries",()=>{
    const result=normalizeDialog({id:"fixture-dialog",message:"Fixture",actions:[{id:"cancel",title:"Cancel",style:"cancel"},{id:"ok",title:"OK",style:"warning"}],fields:[{id:"value",type:"text",value:"A😀",maxLength:2}],theme:{surface:{cornerRadius:24},layout:{variant:"leading"},icon:{descriptor:{type:"sfSymbol",name:"checkmark.circle",fallback:{type:"asset",android:"ic_check"}}}}},"instance-1","generated");
    expect(result).toEqual(require("../v2/__fixtures__/v2-dialog.json"));
    expect(truncateUtf16("😀",1)).toBe("");
    expect(truncateUtf16("😀x",2)).toBe("😀");
    expect(Object.isFrozen(result.options.actions)).toBe(true);
  });
  it("matches the shared persistent toast fixture",()=>{
    const result=normalizeToast({id:"fixture-toast",title:"Fixture",duration:0,theme:{layout:{position:"bottom"},surface:{backgroundColor:"#123456cc"}}},"instance-2","generated");
    expect(result).toEqual(require("../v2/__fixtures__/v2-toast.json"));
  });
  it("rejects bad actions, fields, duration, appearance and patches",()=>{
    const base={title:"Test",actions:[{id:"ok",title:"OK"}]};
    for(const options of [
      {...base,title:" ",message:null}, {...base,actions:[]},
      {...base,actions:[{id:"ok",title:"OK"},{id:"ok",title:"Again"}]},
      {...base,actions:[{id:"ok",title:"OK",appearance:"unknown"}]},
      {...base,fields:[{id:"field",type:"text",maxLength:0}]},
    ]) expect(()=>normalizeDialog(options as any,"instance","generated")).toThrow("burnt");
    for(const duration of [-1,Infinity,61,NaN]) expect(()=>normalizeToast({title:"Test",duration},"instance","generated")).toThrow("burnt");
    expect(()=>normalizeToastPatch({})).toThrow("burnt");
    expect(()=>normalizeToastPatch({layout:"pill"} as any)).toThrow("burnt");
  });
});
