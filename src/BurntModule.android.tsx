import { AlertOptions, ToastOptions } from "./types";
import { ToastAndroid } from "react-native";
import { callNative } from "./nativeModule";
import type { DialogOptions, DialogResult } from "./dialog.types";


export default {
  alertAsync({ message, title, preset, duration }: AlertOptions) {
    this.toastAsync({
      message,
      title,
      preset: preset == "done" ? "done" : preset == "error" ? "error" : "done",
      duration,
    });
  },
  toastAsync({ title, duration = 5, from = 'bottom' }: Pick<ToastOptions, "title" | "duration" | "from" | "message" | "preset">) {
    ToastAndroid.showWithGravityAndOffset(
      title,
      duration * 1000,
      from === 'bottom' ? ToastAndroid.BOTTOM : ToastAndroid.TOP,
      25,
      50
    );
  },
  async dialogAsync(options: DialogOptions): Promise<DialogResult> {
    return callNative<Promise<DialogResult>>("dialogAsync", options);
  },
  async dismissAllDialogsAsync(): Promise<void> {
    return callNative<Promise<void>>("dismissAllDialogsAsync");
  },
  dismissAllAlertsAsync() {},
};
