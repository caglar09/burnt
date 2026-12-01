import { dialog, confirm, prompt, dismissAllDialogs } from "../dialog";
import { showDialog, getCapabilities, dismissAllCustomDialogs } from "../v2/overlay";
import BurntModule from "../BurntModule";

jest.mock("../v2/overlay",()=>({
  showDialog:jest.fn(),getCapabilities:jest.fn(()=>({dialogHandles:true,dialogTheming:true})),dismissAllCustomDialogs:jest.fn(()=>Promise.resolve())
}));
jest.mock("../BurntModule",()=>({__esModule:true,default:{dialogAsync:jest.fn(),dismissAllDialogsAsync:jest.fn()}}));
const show=showDialog as jest.Mock;
describe("v2 opt-in dialog wrappers",()=>{
  beforeEach(()=>jest.clearAllMocks());
  it("routes a themed message-only dialog to the native handle result",async()=>{
    const result={status:"action",actionId:"ok",values:{}};
    show.mockReturnValueOnce({result:Promise.resolve(result)});
    await expect(dialog({message:"Only message",theme:{surface:{cornerRadius:24}},actions:[{id:"ok",title:"OK"}]})).resolves.toEqual(result);
    expect(show).toHaveBeenCalledWith(expect.objectContaining({message:"Only message",theme:{surface:{cornerRadius:24}}}));
    expect(BurntModule.dialogAsync).not.toHaveBeenCalled();
  });
  it("preserves empty prompt submission and explicit cancel",async()=>{
    show.mockReturnValueOnce({result:Promise.resolve({status:"action",actionId:"confirm",values:{value:""}})})
      .mockReturnValueOnce({result:Promise.resolve({status:"action",actionId:"cancel",values:{value:""}})});
    await expect(prompt({title:"Optional",theme:{},multiline:true})).resolves.toBe("");
    await expect(prompt({title:"Optional",theme:{}})).resolves.toBeNull();
  });
  it("routes themed confirmation and drains both lanes through the v2 method",async()=>{
    show.mockReturnValueOnce({result:Promise.resolve({status:"action",actionId:"confirm",values:{}})});
    await expect(confirm({title:"Proceed?",themeId:"sample"})).resolves.toBe(true);
    expect(show).toHaveBeenCalledWith(expect.objectContaining({themeId:"sample"}));
    await dismissAllDialogs();expect(dismissAllCustomDialogs).toHaveBeenCalledTimes(1);
    expect(getCapabilities).toHaveBeenCalled();
  });
});
