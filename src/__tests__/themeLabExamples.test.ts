import { normalizeDialog, normalizeToast } from "../v2/descriptor";
import { configure, resolveTheme } from "../v2/theme";
import { initialSettings, prepareThemes, dialogExample, toastExample, themes } from "../../fixtures/foundation-expo/themeLabExamples";
import type { DialogScenario, LabSettings } from "../../fixtures/foundation-expo/themeLabExamples";

jest.mock("burnt",()=>require("../v2/theme"),{virtual:true});
describe("Theme Lab examples",()=>{
  afterEach(async()=>configure({dialog:{theme:null,themeId:null},toast:{theme:null,themeId:null}}));
  it("normalizes each showcase under all registry scopes and layouts",async()=>{
    const scenarios:DialogScenario[]=["standard","message-only","four-actions","prompt","long","localized"];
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
