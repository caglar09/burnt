// Web and non-native resolver: deliberately no Expo dependency.
import { BurntError } from "./errors";
import { noCapabilities } from "./transport.types";
import type { OverlayTransport } from "./transport.types";
const unsupported = () => { throw new BurntError("ERR_NATIVE_UNAVAILABLE","Custom overlays require a native Burnt build."); };
const transport: OverlayTransport = {capabilities:()=>noCapabilities(),invoke:unsupported,listen:unsupported};
export default transport;
