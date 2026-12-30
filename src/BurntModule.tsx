const isDev = typeof __DEV__ !== "undefined" ? __DEV__ : true;

export default {
  toastAsync() {
    if (isDev) {
      console.log(
        "[burnt] Burnt.alert() is not implemented on this platform. Just making sure you know."
      );
    }
  },
  alertAsync() {
    if (isDev) {
      console.log(
        "[burnt] Burnt.alert() is not implemented on this platform. Just making sure you know."
      );
    }
  },
  dialogAsync(): Promise<import("./dialog.types").DialogResult> {
    return Promise.resolve({ status: "dismissed", reason: "lifecycle" });
  },
  dismissAllDialogsAsync(): Promise<void> { return Promise.resolve(); },
  dismissAllAlertsAsync() {
    if (isDev) {
      console.log(
        "[burnt] Burnt.dismissAllAlerts() is not implemented on this platform. Just making sure you know."
      );
    }
  },
} as any;
