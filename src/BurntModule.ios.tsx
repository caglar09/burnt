import { callNative } from "./nativeModule";

import { processColor } from "react-native";
import { AlertOptions, IconParams, ToastOptions } from "./types";

const getPlatfomIconProps = (params: IconParams) => {
  const color = params.ios?.color ? processColor(params.ios?.color) : null;
  return { ...params.ios, color };
};
export default {
  toastAsync(options: ToastOptions) {
    return callNative<Promise<void>>("toastAsync", {
      ...options,
      icon:
        options.preset === "custom"
          ? getPlatfomIconProps(options.icon)
          : undefined,
    });
  },
  alertAsync(options: AlertOptions) {
    return callNative<Promise<void>>("alertAsync", {
      ...options,
      icon:
        options.preset === "custom"
          ? getPlatfomIconProps(options.icon)
          : undefined,
    });
  },
  async dialogAsync(options: import("./dialog.types").DialogOptions): Promise<import("./dialog.types").DialogResult> {
    return callNative<Promise<import("./dialog.types").DialogResult>>("dialogAsync", options);
  },
  async dismissAllDialogsAsync(): Promise<void> {
    return callNative<Promise<void>>("dismissAllDialogsAsync");
  },
  dismissAllAlertsAsync() {
    return callNative<Promise<void>>("dismissAllAlertsAsync");
  },
};
