# Burnt v2 — Theme Lab and integration guide

Status: candidate implementation, not a published or certified release. This guide uses only Burnt's public APIs and generic example assets. The Theme Lab and legacy regression screens live together in example/.

## Run the existing example
Use the project's existing `example/package.json`, native projects and lockfiles; no new Expo/RN version is selected. From repository root:
```sh
yarn install
yarn build
cd example
yarn install
yarn ios
# or: yarn android
```
For existing native projects do not run clean prebuild. For optional font/icon tests run `python3 resources/install.py --platform ios` or `--platform android` before the corresponding native rebuild (iOS requires CocoaPods/xcodeproj). See [example README](../example/README.md). The Babel aliases and native autolinking point to local source, not a new tarball fixture. Rebuild after native edits. No Expo Go. Modern Expo and independent bare RN compatibility remain unverified.

## Open the Lab
Launch example, select **Open Theme Lab**. The editor can choose global, named or per-call theme; change layout, accent, dark surface, corner radius, text size, bundled font, SF Symbol/sample/missing icon, separator, position, toast layer, animation, reduced motion, gestures, lifecycle and queue policy. Apply / inspect resolved theme displays the actual immutable resolved token snapshot. Each preview invokes native Burnt (no React imitation). The isolated fixture resets its global configuration when switching scope or leaving; it is not a consuming-app adapter.

- **Dialog:** standard/watermark/leading, message-only, four actions including loading/disabled, long content, localized/RTL sample, prompt with required and optional fields, prompt plus delayed toast.
- **Toast:** banner/pill, top/bottom, persistent, same-ID replace, exact handle update/dismiss, timeout, both layers and gesture controls.
- **Hosts:** root, RN Modal, nested RN Modal, and a transparent RN Modal bottom-sheet-shaped host (not a third-party sheet library). Tap counter and keyboard focus indicator help observe passthrough/focus. Open a new modal with a persistent toast already active.
- **Lifecycle:** select resume or dismiss, show prompt/toast, use Home/background then return. Stress 20 same-ID replacements, queue three dialogs, deliberately block JS for 1.2s after a one-second toast is shown. Never use the stress-only busy loop in an application.
- **Diagnostics:** actual getCapabilities, unknown theme rejection, native v2 call on missing/older binary, bounded event history and result status/action ID. No prompt values, titles, messages or raw errors logged. For a genuine missing/old capability test use a matching older build/web; the screen does not fake native flags.

## API selection
Legacy `toast()`, `alert()`, `dismissAllAlerts()` retain their old behavior. Ordinary `dialog/confirm/prompt` preserve their legacy path; v2-only options opt in, explicit `showDialog()` and `showToast()` always require v2 capabilities. On web native custom APIs are unsupported; retain legacy web paths. Check availability before use:
```ts
import * as Burnt from "burnt";
const caps = Burnt.getCapabilities();
if (caps.dialogHandles && caps.dialogTheming) {
  const handle = Burnt.showDialog({
    message: "Continue?",
    actions: [
      { id: "cancel", title: "Cancel", role: "cancel" },
      { id: "ok", title: "Continue", role: "default" },
    ],
  });
  const result = await handle.result;
  // Do not equate cancellation with confirmation.
}
```
`shown` only resolves after native presentation; handle result/hidden is authoritative. A request cancelled before presentation may reject shown and resolve result/hidden. Catch both if using both. Use handles for exact instance commands, logical ID for current instance commands. Never use a stale handle to update a replacement. Default background dismiss; opt in to same-owner resume only when appropriate; no process-death restoration. Loading and disabled are static request flags.

## Themes and localization
```ts
await Burnt.registerTheme("dialog", "sample", {
  surface: { cornerRadius: 24, backgroundColor: "#FFFFFF" },
  actions: { appearances: { accent: { backgroundColor: "#047857", text: { color: "#FFFFFF" } } } },
});
await Burnt.configure({ dialog: { theme: { layout: { spacing: 16 } }, themeId: "sample" } });
const handle = Burnt.showDialog({
  title: "İşleme devam edilsin mi?",
  theme: { header: { separator: { visible: true } } },
  actions: [
    { id: "cancel", title: "Vazgeç", role: "cancel" },
    { id: "ok", title: "Devam et", appearance: "accent" },
  ],
});
await handle.result;
```
Built-in defaults < global < named < call override. Named replacements affect subsequent snapshots, not accepted requests. Pass localized title/message/action/placeholder/field validation strings yourself; no automatic translation. Use role for semantics, appearance for color. Use explicit field validationMessage to avoid English fallback. Use safe bundled assets, not URLs or arbitrary JSX. The [typed examples](../example/themeLabExamples.ts) are the executable source of showcase requests.

```ts
const toast = Burnt.showToast({
  id: "sample-status", title: "Working", duration: 0, layout: "pill",
  theme: { layout: { position: "bottom" }, overlay: { toastLayer: "aboveDialog" } },
});
await toast.shown;
await toast.update({ title: "Done", duration: 3, haptic: "success" });
await toast.hidden;
```
## Resources
[Fixture resource installer](../example/resources/README.md) generates a generic icon and fetches ABeeZee under SIL OFL 1.1, with pinned digests and license. Install in native application bundle before building. iOS asset catalog and registered font PostScript family; Android drawable and font resource identifiers with tools:keep. Android API <26 font fallback; no remote runtime resources. SF Symbol on Android needs explicit asset fallback. Verify actual font/resource resolution and shrink behavior in release.

## Limits and evidence
Do not claim universal RN Modal layering: Android later-modal ordering, belowDialog fallback, IME/passthrough and focus require device evidence. Native UI accessibility, high font scale, RTL, memory, runtime reload and same-owner resume are not established by SDK compile. G1/G2 remain open. See [Part 06 verification](PART_06_VERIFICATION.md) and [Part 07 verification](PART_07_VERIFICATION.md) for exact test cases and actual status.
