import { callNative } from "../nativeModule";
import { NativeModules } from "react-native";

jest.mock("react-native",()=>({NativeModules:{},TurboModuleRegistry:{get:jest.fn()}}),{virtual:true});
const resolve=jest.fn();
Object.defineProperty(NativeModules,"Burnt",{get:resolve,configurable:true});

describe("native module compatibility", () => {
  beforeEach(() => resolve.mockReset());
  it("does not resolve the native module at import", () => {
    expect(resolve).not.toHaveBeenCalled();
  });
  it("reports a missing binary on invocation", () => {
    resolve.mockImplementation(() => { throw new Error("missing"); });
    expect(() => callNative("dialogAsync", {})).toThrow("Native module unavailable");
    try { callNative("dialogAsync", {}); } catch (e) {
      expect(e).toMatchObject({ code: "ERR_NATIVE_UNAVAILABLE" });
    }
  });
  it("gates methods absent in older binaries without blocking legacy methods", () => {
    const native = { toastAsync: jest.fn() };
    resolve.mockReturnValue(native);
    callNative("toastAsync", { title: "fixture" });
    expect(native.toastAsync).toHaveBeenCalledWith({ title: "fixture" });
    try { callNative("dialogAsync", {}); throw new Error("unexpected success"); } catch (e) {
      expect(e).toMatchObject({ code: "ERR_UNSUPPORTED_CAPABILITY" });
    }
  });
  it("preserves receiver, arguments, return value and native errors", async () => {
    const native = {
      dialogAsync: jest.fn(function (this: unknown, value: unknown) {
        expect(this).toBe(native);
        return Promise.resolve(value);
      }),
    };
    resolve.mockReturnValue(native);
    await expect(callNative("dialogAsync", { id: "ok" })).resolves.toEqual({ id: "ok" });
    native.dialogAsync.mockRejectedValueOnce(new Error("native error"));
    await expect(callNative("dialogAsync", {})).rejects.toThrow("native error");
  });
});
