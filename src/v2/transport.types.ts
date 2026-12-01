import type { Capabilities, Subscription } from "./api.types";
import type { ThemeKind } from "./theme.types";
export interface OverlayTransport {
  capabilities(): Capabilities;
  invoke(method: string, ...args: unknown[]): unknown;
  listen(kind: ThemeKind, listener: (value: unknown) => void): Subscription;
}
export const noCapabilities = (nativeAvailable = false): Capabilities => ({
  nativeAvailable,apiVersion:null,schemaVersion:null,dialogTheming:false,dialogHandles:false,
  toastBanner:false,toastEvents:false,dialogEvents:false,lifecycleResume:false,
});
