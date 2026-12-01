// Resolve on invocation, never at module import. Expo remains a native host prerequisite.
type NativeMethods = Record<string, unknown>;

export function callNative<T>(method: string, ...args: unknown[]): T {
  let native: NativeMethods;
  try {
    // Keep this lazy: an absent/older binary must not prevent importing Burnt.
    const { requireNativeModule } = require("expo-modules-core");
    native = requireNativeModule("Burnt");
    if (!native) throw new Error("Missing Burnt");
  } catch {
    throw Object.assign(new Error("[burnt] Native module unavailable; rebuild the app with Burnt installed."), {
      code: "ERR_NATIVE_UNAVAILABLE",
    });
  }
  const fn = native[method];
  if (typeof fn !== "function") {
    throw Object.assign(new Error("[burnt] Native binary does not support " + method + "; rebuild the app."), {
      code: "ERR_UNSUPPORTED_CAPABILITY",
    });
  }
  return fn.apply(native, args) as T;
}
