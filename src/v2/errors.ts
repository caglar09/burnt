export type BurntErrorCode =
  | "ERR_NATIVE_UNAVAILABLE" | "ERR_UNSUPPORTED_CAPABILITY" | "ERR_INVALID_OPTIONS"
  | "ERR_THEME_REGISTRY_FULL" | "ERR_UNKNOWN_THEME" | "ERR_DIALOG_ACTIVE" | "ERR_HOST_UNAVAILABLE"
  | "ERR_QUEUE_FULL" | "ERR_NOT_SHOWN" | "ERR_NATIVE_PROTOCOL";

export class BurntError extends Error {
  constructor(public readonly code: BurntErrorCode, message: string) {
    super("[burnt] " + message);
    this.name = "BurntError";
    Object.setPrototypeOf(this, BurntError.prototype);
  }
}

export function invalid(path: string): never {
  // Only schema paths, never consumer values.
  throw new BurntError("ERR_INVALID_OPTIONS", "Invalid option at " + path);
}
