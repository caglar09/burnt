import {allScenarios,categories,combinedStatus,missingCapabilities,eventMetadata,sameStates,executeScenario} from "../../example/behaviorScenarios";
import type {ScenarioContext,EventRecord} from "../../example/behaviorScenarios";
import type {Capabilities,OverlayEvent,DialogHandle,ToastHandle,OverlayDialogResult} from "../v2/api.types";
const caps:Capabilities={nativeAvailable:true,apiVersion:2,schemaVersion:2,dialogHandles:true,dialogTheming:true,dialogEvents:true,toastBanner:true,toastEvents:true,lifecycleResume:true};
describe("Behavior Lab scenario contract",()=>{
  it("has unique scenarios and covers every test category",()=>{
    expect(new Set(allScenarios.map(s=>s.id)).size).toBe(allScenarios.length);
    for(const category of categories.filter(c=>c.id!=="diagnostics"))expect(allScenarios.some(s=>s.category===category.id)).toBe(true);
    for(const s of allScenarios){expect(s.expected.length).toBeGreaterThan(0);expect(missingCapabilities(s,caps)).toEqual([]);}
    expect(missingCapabilities(allScenarios.find(s=>s.id==="resume-toast")!,{...caps,lifecycleResume:false})).toEqual(["lifecycleResume"]);
  });
  it("does not treat automated checks as a visual pass",()=>{
    expect(combinedStatus("PASS",true)).toBe("CHECK");
    expect(combinedStatus("PASS",true,"FAIL")).toBe("FAIL");
    expect(combinedStatus("PASS",true,"PASS")).toBe("PASS");
    expect(combinedStatus("FAIL",true,"PASS")).toBe("FAIL");
    expect(combinedStatus("CANCELLED",false)).toBe("CANCELLED");
  });
  it("keeps event metadata only and tests ordered instance states",()=>{
    const event:OverlayEvent={id:"test",instanceId:"one",sequence:1,state:"hidden",reason:"programmatic",result:{status:"action",actionId:"continue",values:{sample:"private"}}};
    const meta=eventMetadata(event);expect(meta).not.toHaveProperty("result");expect(JSON.stringify(meta)).not.toContain("private");
    const records:EventRecord[]=[{...meta,state:"shown"}, {...meta,instanceId:"other",state:"shown"}, {...meta,sequence:2}];
    expect(sameStates(records,"one",["shown","hidden"])).toBe(true);
    expect(sameStates(records,"one",["hidden","shown"])).toBe(false);
  });
  function fixture(){
    const events:EventRecord[]=[],checks:string[]=[];
    const context:ScenarioContext={
      dialog:()=>{throw Error("not used");},toast:()=>{throw Error("not used");},
      wait:p=>p,delay:async()=>{},events:()=>events,check:(ok,label)=>{checks.push(label);if(!ok)throw Error(label);},note:()=>{},
      dismissAll:async()=>{},openModal:()=>{},focusInput:async()=>{},outsideTaps:()=>0
    };
    return {context,events,checks};
  }
  it("rejects an incorrect native gesture reason instead of marking PASS",async()=>{
    const f=fixture();
    f.context.toast=()=>{const e:OverlayEvent={id:"t",instanceId:"t1",state:"hidden",sequence:2,reason:"timeout"};f.events.push({...e,state:"shown",sequence:1},e);return {id:"t",instanceId:"t1",shown:Promise.resolve(),hidden:Promise.resolve(e),dismiss:async()=>{},update:async()=>{}};};
    await expect(executeScenario("tap",f.context)).rejects.toThrow("expected tap");
  });
  it("accepts an observed native tap terminal",async()=>{
    const f=fixture();
    f.context.toast=()=>{const e:OverlayEvent={id:"t",instanceId:"t1",state:"hidden",sequence:2,reason:"tap"};f.events.push({...e,state:"shown",sequence:1},e);return {id:"t",instanceId:"t1",shown:Promise.resolve(),hidden:Promise.resolve(e),dismiss:async()=>{},update:async()=>{}};};
    await executeScenario("tap",f.context);expect(f.checks).toHaveLength(2);
  });
  it("checks the expected reject code and surviving dialog action",async()=>{
    const f=fixture();let n=0;
    f.context.dialog=()=>{const id=String(++n);if(n===2){const failure=Promise.reject({code:"ERR_DIALOG_ACTIVE"});void failure.catch(()=>{});return {id,instanceId:id,shown:failure,result:failure,dismiss:async()=>{}};}
      f.events.push({id,instanceId:id,sequence:1,state:"shown"});
      return {id,instanceId:id,shown:Promise.resolve(),result:Promise.resolve({status:"action",actionId:"continue",values:{}}),dismiss:async()=>{}};
    };
    await executeScenario("reject",f.context);
    expect(f.checks.some(x=>x.includes("ERR_DIALOG_ACTIVE"))).toBe(true);
  });
});
