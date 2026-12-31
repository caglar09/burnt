import { normalizeDialog, normalizeToast, normalizeToastPatch } from "../v2/descriptor";

describe("overlay test identifiers",()=>{
  it("resolves stable element IDs and explicit overrides",()=>{
    const {options}=normalizeDialog({title:"Test",testIDPrefix:"dialog",testIDs:{title:"custom-title"},fields:[{id:"name",type:"text"}],actions:[{id:"ok",title:"OK",testID:"submit"}]},"instance","overlay");
    expect(options.testID).toBe("dialog");
    expect(options.testIDs).toMatchObject({title:"custom-title",message:"dialog.message"});
    expect(options.fields).toEqual([expect.objectContaining({testID:"dialog.field.name",testIDs:{label:"dialog.field.name.label",error:"dialog.field.name.error"}})]);
    expect(options.actions).toEqual([expect.objectContaining({testID:"submit"})]);
    expect(options).not.toHaveProperty("testIDPrefix");
  });
  it("rejects duplicate and blank IDs",()=>{
    expect(()=>normalizeToast({title:"Test",testID:"same",testIDs:{title:"same"}},"instance","overlay")).toThrow();
    expect(()=>normalizeToast({title:"Test",testIDs:{title:" "}},"instance","overlay")).toThrow();
  });
  it("keeps legacy options free of generated IDs",()=>{
    const {options}=normalizeToast({title:"Test"},"instance","overlay");
    expect(options).not.toHaveProperty("testIDs");
    expect(options).not.toHaveProperty("testID");
  });
  it("accepts partial identifier patches",()=>{
    expect(normalizeToastPatch({testIDs:{title:"updated"}})).toEqual({testIDs:{title:"updated"}});
  });
});
