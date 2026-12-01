import { normalizeDialog, normalizeToast } from "../v2/descriptor";
import { configure, resolveTheme } from "../v2/theme";
import { initialSettings, prepareThemes, dialogExample, toastExample, themes } from "../../example/themeLabExamples";
import type { DialogScenario, LabSettings } from "../../example/themeLabExamples";

jest.mock("burnt",()=>require("../v2/theme"),{virtual:true});
describe("Theme Lab examples",()=>{
  afterEach(async()=>configure({dialog:{theme:null,themeId:null},toast:{theme:null,themeId:null}}));
  it("normalizes each showcase under all registry scopes and layouts",async()=>{
    const scenarios:DialogScenario[]=["standard","message-only","four-actions","prompt","long","localized","long-prompt","all-keyboards","long-textarea","required-last","fixed-chrome-stress"];
    for(const scope of ["global","named","call"] as const)for(const variant of ["standard","watermark","leading"] as const){
      const settings:LabSettings={...initialSettings,scope,variant,customFont:true,icon:"asset",lifecycle:"resume"};
      const selection=await prepareThemes(settings);
      for(const scenario of scenarios){
        const d=normalizeDialog(dialogExample(settings,selection.dialog,scenario),"instance","logical");
        expect(d.theme.layout?.variant).toBe(variant);
        expect(d.options.lifecycle).toBe("resume");
        expect(d.theme.typography?.title?.font?.android?.resource).toBe("burnt_lab_font");
      }
      for(const toastVariant of ["pill","banner"] as const){
        const t=normalizeToast(toastExample({...settings,toastVariant,duration:0},selection.toast,"persistent"),"toast-instance","logical");
        expect(t.options.layout).toBe(toastVariant);
        expect(t.options.duration).toBe(0);
      }
    }
  });
  it("keeps scroll stress examples and height overrides in the descriptor",async()=>{
    const settings:LabSettings={...initialSettings,maxHeight:"50%",scrollable:false};
    const selection=await prepareThemes(settings);
    const make=(scenario:DialogScenario)=>normalizeDialog(dialogExample(settings,selection.dialog,scenario),"instance","logical");
    expect(make("long").options.message).toContain("END OF CONTENT");
    expect(make("long").theme.surface?.maxHeight).toBe("50%");
    expect(make("long").theme.layout?.scrollable).toBe(false);
    expect(make("long-prompt").options.fields).toHaveLength(12);
    expect(make("fixed-chrome-stress").options.actions).toHaveLength(8);
    expect(make("all-keyboards").options.fields).toHaveLength(6);
    expect((make("long-textarea").options.fields as Array<{value:string}>)[0].value).toContain("END OF TEXTAREA");
    expect((make("required-last").options.fields as Array<{required:boolean}>)[0].required).toBe(true);
  });
  it("preserves a previous resolved snapshot on named replacement",async()=>{
    const first={...initialSettings,scope:"named" as const,color:"#047857"};
    const select=await prepareThemes(first);
    const saved=resolveTheme("toast",select.toast);
    await prepareThemes({...first,color:"#BE123C"});
    expect(saved.surface?.backgroundColor).toBe("#047857");
    expect(resolveTheme("toast",select.toast).surface?.backgroundColor).toBe("#BE123C");
    expect(themes({...first,icon:"missing"}).toast.icon?.descriptor).toMatchObject({type:"asset",android:"burnt_lab_missing"});
  });
});
