<div align="center">

<img src="docs/assets/burnt-showcase.svg" alt="Burnt native overlay SDK — illustrative native forms, custom themes and live toasts" width="100%" />

# Burnt — Native Overlay SDK

**Native by design. Powerful by default.**

A themeable, imperative native overlay toolkit for React Native and Expo.<br />
Custom dialogs, interactive forms, banner and pill toasts, exact-instance handles and lifecycle-aware presentation — without mounting overlay UI in the React component tree.

[![iOS](https://img.shields.io/badge/iOS-UIKit%20%2F%20Swift-111827?style=flat-square)](docs/ARCHITECTURE.md)
[![Android](https://img.shields.io/badge/Android-Views%20%2F%20Kotlin-047857?style=flat-square)](docs/ARCHITECTURE.md)
[![API](https://img.shields.io/badge/Overlay%20API-v2%20candidate-FB9A70?style=flat-square)](docs/API_CONTRACT.md)
[![JS checks](https://github.com/caglar09/burnt/actions/workflows/native-dialog-js.yml/badge.svg?branch=feat%2Fpart-07-theme-lab)](https://github.com/caglar09/burnt/actions/workflows/native-dialog-js.yml)
[![License](https://img.shields.io/badge/License-MIT-64748B?style=flat-square)](LICENSE)

[Quick start](#quick-start) · [Dialogs](#native-dialogs) · [Toasts](#native-toasts) · [Themes](#theme-engine) · [Playground](#developer-playground) · [API reference](#api-at-a-glance)

</div>

> [!IMPORTANT]
> This is the enhanced Burnt fork, developed on [`feat/part-07-theme-lab`](https://github.com/caglar09/burnt/tree/feat/part-07-theme-lab). Overlay API v2 is a development candidate, **not a published npm v2 release**. Existing APIs remain available. The artwork above illustrates the design possibilities, not device screenshots. See the [verification status](#verification--compatibility) before adopting the new APIs in production.

## Why Burnt?

A toast should not steal input focus. A confirmation should not disappear behind a React Native modal. A long form should not hide its actions. And an overlay should have a clear lifecycle — not a collection of JS timers and global React state.

Burnt addresses these problems with **native presentation, typed design tokens, and a coordinated overlay lifecycle**.

| | Capability | What it gives you |
|:--:|:--|:--|
| 🎨 | **Design system in native UI** | Global defaults, named themes, per-call overrides; colors, surfaces, icons, fonts and action appearances |
| 💬 | **Interactive dialogs** | Standard, watermark and leading layouts, optional titles, multi-field forms, validation, loading/disabled actions |
| 📌 | **Adaptive scrolling** | Pinned header/footer, scrollable body, keyboard-aware sizing and whole-card fallback when space is constrained |
| 🔔 | **Custom toasts** | Native banner and pill layouts, top/bottom positioning, haptics, tap/swipe dismissal and persistent notifications |
| 🪟 | **Overlay coordination** | Separate native dialog/toast lanes, above/below-dialog policy, focus and touch handling |
| 🔄 | **Lifecycle control** | Explicit dismiss/resume policies, exact-instance handles, bounded queues and native timeouts |
| 🧪 | **Developer Playground** | Live Theme Lab, 24 guided Behavior Lab scenarios, capability inspection and metadata-only diagnostics |

## Quick start

Import the fork's local build and check the capabilities of the **installed native binary**.

```ts
import * as Burnt from "burnt";

const capabilities = Burnt.getCapabilities();

if (capabilities.toastBanner) {
  const toast = Burnt.showToast({
    title: "Changes saved",
    message: "Everything is up to date.",
    layout: "banner",
    duration: 3,
    haptic: "success",
  });

  await toast.shown;     // Actual presentation, not just admission.
  await toast.hidden;    // Native terminal event.
}
```

For setup, native rebuilds and the existing example, see [Installation](#installation). The v2 examples below assume the corresponding capability is available; handle typed errors when a request is invalid or native support is missing.

## Native dialogs

### From a simple confirmation to a complete native form

```ts
const confirmed = await Burnt.confirm({
  title: "Delete this item?",
  message: "This action cannot be undone.",
  confirmText: "Delete",
  cancelText: "Cancel",
  destructive: true,
  // Explicitly select the custom renderer.
  theme: {
    surface: { cornerRadius: 24 },
  },
});
```

`showDialog()` gives you the full v2 contract — structured actions, multiple inputs, independent visual appearances and an exact-instance handle.

```ts
const dialog = Burnt.showDialog({
  title: "Edit profile",
  message: "Keep your details up to date.",
  icon: "info",
  queuePolicy: "enqueue",
  fields: [
    {
      id: "name",
      type: "text",
      label: "Display name",
      required: true,
      maxLength: 80,
      autoCapitalize: "words",
      validationMessage: "Enter a display name.",
    },
    {
      id: "email",
      type: "text",
      label: "Email address",
      keyboardType: "email-address",
      autoCapitalize: "none",
    },
    {
      id: "bio",
      type: "textarea",
      label: "About you",
      maxLength: 500,
    },
  ],
  actions: [
    { id: "cancel", title: "Cancel", role: "cancel" },
    { id: "save", title: "Save", role: "default" },
  ],
  theme: {
    surface: { width: "90%", maxWidth: 440, maxHeight: "80%" },
    layout: { variant: "standard", scrollable: true },
    fields: { cornerRadius: 12, textareaHeight: 120 },
    header: { separator: { visible: true } },
  },
});

const result = await dialog.result;

if (result.status === "action" && result.actionId === "save") {
  // Use result.values.name, result.values.email, result.values.bio.
  // Keep real user input out of diagnostic logs.
}
```

**Native dialog anatomy**

```text
┌──────────────────────────────┐
│       Icon + title           │  Fixed header
├──────────────────────────────┤
│ Message                      │
│ Text field                   │
│ Textarea                     │  Scrollable body
│ Inline validation            │
├──────────────────────────────┤
│     Cancel       Save        │  Fixed footer
└──────────────────────────────┘
```

- **Three layouts:** standard, watermark, leading.
- **Native forms:** text and textarea, six keyboard types, required fields, UTF-16 max length, inline errors, focus reveal.
- **Flexible actions:** up to 16 unique actions and 16 fields, row/column/auto action layout, destructive/cancel roles, named appearances and static loading/disabled flags.
- **Adaptive size:** short content stays compact; long body scrolls while header and actions remain visible when they fit. Extremely small viewports or oversized chrome fall back to whole-card scrolling. A title-less dialog does not reserve an empty title region.
- **Result semantics:** actions return an action ID and field values; dismissals return a reason. Cancel bypasses required validation by default.

Use `prompt()` for a single input. Use `showDialog()` when you need a complete custom form, exact-instance dismissal or explicit v2 result typing.

## Native toasts

### A notification that looks like your product

```ts
Burnt.showToast({
  title: "Connection restored",
  layout: "pill",
  duration: 3,
  theme: {
    layout: { position: "bottom", safeAreaOffset: 16 },
    surface: { backgroundColor: "#065F46", padding: 12 },
    typography: {
      titleStyle: { color: "#FFFFFF", fontWeight: "600" },
    },
    interaction: { tapToDismiss: true, swipeToDismiss: true },
  },
});
```

### One toast. An entire operation.

A persistent toast can represent an ongoing operation without repeatedly recreating the notification.

```ts
const upload = Burnt.showToast({
  id: "upload",
  title: "Uploading…",
  message: "Please keep the app open.",
  duration: 0, // Persistent in the custom renderer.
  layout: "banner",
  theme: {
    interaction: { tapToDismiss: false, swipeToDismiss: false },
  },
});

await upload.shown;

try {
  // Run your actual upload here.
  await upload.update({
    title: "Upload complete",
    message: "Your file is ready.",
    duration: 3,
    haptic: "success",
  });
} catch (error) {
  await upload.dismiss();
  throw error;
}
```

An update patches the same instance. Updating duration resets the timer; omitting duration preserves remaining time. Showing another toast with the same logical ID instead **replaces** it with a new instance. Stale handles cannot dismiss a replacement.

| Customize | Options |
|:--|:--|
| Layout | `banner`, `pill`, top/bottom, width, max width, safe-area offset |
| Appearance | Surface, corner radius, padding, border, shadow, title/message styles |
| Resources | SF Symbol with optional bundled asset fallback, bundled icons and fonts |
| Interaction | Tap/swipe dismissal, haptics, entrance animation and reduced motion |
| Lifetime | 0 (persistent), 1–60 seconds or other finite values in 0–60 range; default 5s |
| Ordering | `aboveDialog`, `belowDialog` |

Android uses elevation for shadow approximation. Pixel-identical rendering across platforms is not promised.

## Theme engine

### Define a design language once

Themes are validated, immutable snapshots. Configure an entire application, register semantic variants, and override only what changes per request.

```ts
await Burnt.configure({
  dialog: {
    theme: {
      surface: {
        backgroundColor: "#FFFFFF",
        cornerRadius: 24,
        padding: 20,
        maxHeight: "85%",
      },
      typography: {
        title: { fontSize: 22, fontWeight: "700", color: "#0F172A" },
        message: { fontSize: 16, color: "#475569" },
      },
      actions: {
        radius: 12,
        appearances: {
          default: { backgroundColor: "#2563EB", text: { color: "#FFFFFF" } },
        },
      },
    },
  },
  toast: {
    theme: {
      surface: { backgroundColor: "#172554", cornerRadius: 16 },
      layout: { position: "top", safeAreaOffset: 12 },
    },
  },
});
```

### Named themes + local overrides

```ts
await Burnt.registerTheme("dialog", "danger", {
  layout: { variant: "leading" },
  icon: { placement: "leading", size: 32, tint: "#DC2626" },
  actions: {
    appearances: {
      danger: {
        backgroundColor: "#B91C1C",
        text: { color: "#FFFFFF", fontWeight: "700" },
      },
    },
  },
});

const deletion = Burnt.showDialog({
  themeId: "danger",
  title: "Delete item?",
  message: "This action cannot be undone.",
  icon: "warning",
  actions: [
    { id: "cancel", title: "Cancel", role: "cancel" },
    { id: "delete", title: "Delete", role: "destructive", appearance: "danger" },
  ],
  theme: {
    surface: { cornerRadius: 28 },
  },
});
```

Theme precedence, from lowest to highest:

```mermaid
flowchart LR
    A[Built-in defaults] --> B[Global theme]
    B --> C[Named theme]
    C --> D[Per-call override]
    D --> E[Immutable native snapshot]
```

Inspect the final theme with `Burnt.resolveTheme("dialog", { themeId: "danger" })`. Register/configure before showing overlays. Re-registering a theme affects future requests, not already accepted requests.

For full token names, unit ranges, color format (`#RRGGBB` / `#RRGGBBAA`) and bundled asset/font setup, see the [Theme contract](docs/THEME_CONTRACT.md) and [Theme Lab guide](docs/THEME_LAB_GUIDE.md). v2 accepts JSON-compatible design descriptors, not arbitrary JSX, remote images or executable theme functions.

## Overlay coordination & lifecycle

Burnt is designed around a thin TypeScript API and native presentation.

```mermaid
flowchart TD
    A[React Native app] --> B[Typed API + theme registry]
    B --> C[Validated v2 descriptor]
    C --> D[Expo Modules bridge]
    D --> E[Native coordinator]
    E --> F[Dialog lane]
    E --> G[Toast lane]
    F --> H[UIKit / Android Dialog]
    G --> I[Native banner / pill]
    E --> J[Ordered native events + handle results]
    J --> A
```

iOS uses UIKit windows, with an AppDelegate-window fallback for eligible non-scene apps. Android uses Activity-owned Dialog windows and a public-window fallback for lower toast layering. No `SYSTEM_ALERT_WINDOW` permission is required. Rendering lives outside the React Native component tree; native timers and interactions do not require a JS animation loop.

### Predictable concurrency

| Policy / limit | Behavior |
|:--|:--|
| Dialog `enqueue` | Default FIFO ordering |
| Dialog `replace` | Replace active dialog; preserve pending requests |
| Dialog `reject` | Reject a new request while a dialog is active with `ERR_DIALOG_ACTIVE` |
| Pending limits | 16 dialogs / 8 toasts, plus the active instance |
| Ephemeral toast queue TTL | 15 seconds while pending |
| JS in-flight limit | 64 per kind, per runtime |

### Background / resume

```ts
const draft = Burnt.showDialog({
  title: "Leave a note",
  lifecycle: "resume",
  fields: [
    { id: "note", type: "textarea", maxLength: 500 },
  ],
  actions: [
    { id: "cancel", title: "Cancel", role: "cancel" },
    { id: "save", title: "Save" },
  ],
});
```

Default policy is `dismiss`. Opt-in `resume` preserves bounded field text and pauses a finite toast's remaining duration while suspended, for up to 5 minutes. Resume requires the **same native host and JS runtime**; it does not survive process death or Activity/scene destruction and does not automatically reopen the keyboard.

### Observe the native lifecycle

```ts
const subscription = Burnt.addToastListener((event) => {
  // Metadata only — never log user payloads or prompt values.
  console.log(event.instanceId, event.sequence, event.state, event.reason);
});

// On cleanup:
subscription.remove();
```

`shown → suspended → resumed → hidden` is a possible resume path; `failed` is a terminal failure. Events are scoped to this runtime's requests and ordered per instance. Use the handle's promises for individual outcomes and its exact-instance commands for updates/dismissal.

**Platform boundaries:** overlay ordering is implemented with public native APIs. Ordering over a subsequently opened arbitrary RN Modal, Android below-dialog visibility, keyboard/focus behavior and accessibility still need the recorded device matrix. This is not an OS-wide overlay service.

## Developer Playground

One maintained example app. No separate Foundation fixture, forced SDK upgrade or extra sample project.

```bash
git clone https://github.com/caglar09/burnt.git
cd burnt
git checkout feat/part-07-theme-lab

yarn install
yarn build
cd example
yarn install

yarn ios       # or yarn android
```

Use the existing example's dependency versions and checked-in native projects. Rebuild after native changes; refresh CocoaPods if sources changed.

| Playground | Explore |
|:--|:--|
| **Theme Lab** | Live token editor, global/named/per-call scopes, layouts, fonts/icons, forms, keyboard and scroll cases |
| **Behavior Lab** | 24 guided tests for layering, keyboard focus, queues, lifecycle, gestures, update/dismiss and races |
| **Legacy API** | Original alerts/toasts and interactive confirm/prompt regression |
| **Diagnostics** | Capability source, native methods, actual events, error details and copyable metadata-only test reports |

Behavior Lab differentiates **automatic checks** from **manual visual observations**. CHECK is not PASS until the visual result is recorded. Session results are not persisted.

[Example setup and troubleshooting](example/README.md) · [Theme Lab guide](docs/THEME_LAB_GUIDE.md) · [Behavior Lab scenarios](example/behaviorScenarios.ts)

## Installation

### Use the enhanced fork

The public upstream npm package is not evidence that these fork features are installed. To try the v2 candidate, use a local build from the development branch (the Playground commands above are the easiest route). For integration into another test app, build and pack this checkout:

```bash
# In this repository:
yarn install
yarn build
npm pack
```

Install the resulting local package archive in your test app, e.g. `yarn add file:/absolute/path/to/burnt-0.12.0.tgz` if that is the archive npm produced. Verify JS and native autolinking both resolve to this fork, not the upstream binary. Do not publish the archive as a v2 release.

### Expo / bare React Native

- Burnt is built on Expo Modules. Expo applications require a **custom development or native build**, not Expo Go.
- Bare React Native applications need compatible [Expo Modules setup](https://docs.expo.dev/bare/installing-expo-modules/) and native autolinking.
- Use the existing project's compatible dependency versions; if an Expo project has not generated native projects yet, follow its SDK's native build workflow.
- On iOS run `pod install` when native sources/dependencies change; rebuild iOS and Android. Metro reload cannot add new native methods.

Modern Expo, bare RN and New Architecture coverage have not yet been certified for this fork. See [compatibility evidence](docs/COMPATIBILITY_MATRIX.md).

### Web (legacy)

Web retains the original Sonner-backed notifications and browser confirm/prompt fallback. The custom native overlay APIs are not available on web.

```tsx
import { Toaster } from "burnt/web";

export default function Root() {
  return <Toaster position="bottom-right" />;
}
```

Mount the Toaster alongside your app content. For Next.js add `"burnt"` to `transpilePackages` if required. See [Sonner](https://github.com/emilkowalski/sonner) for web toaster configuration.

## API at a glance

| API | Purpose |
|:--|:--|
| `configure(config)` | Set/merge global theme defaults |
| `registerTheme(kind, id, theme)` | Register or replace a named theme |
| `resolveTheme(kind, selection?)` | Inspect an immutable resolved theme |
| `getCapabilities()` | Read real native API/schema and feature support |
| `showDialog(options)` | Return a `DialogHandle` immediately |
| `showToast(options)` | Return a `ToastHandle` immediately |
| `dismissDialog(id)`, `dismissToast(id)` | Dismiss current logical ID |
| `updateToast(id, patch)` | Update the current toast with this logical ID |
| `dismissAllDialogs()`, `dismissAllToasts()` | Drain the corresponding lane |
| `addDialogListener(fn)`, `addToastListener(fn)` | Subscribe to runtime-owned native events |
| `dialog()`, `confirm()`, `prompt()` | Promise-based interactive convenience APIs |
| `toast()`, `alert()`, `dismissAllAlerts()` | Original Burnt paths |

`DialogHandle`: `id`, `instanceId`, `shown`, `result`, `dismiss()`.

`ToastHandle`: `id`, `instanceId`, `shown`, `hidden`, `update(patch)`, `dismiss()`.

Synchronous validation/capability failures throw typed `BurntError`; native admission or presentation failures reject promises. `shown` may reject with `ERR_NOT_SHOWN` if the accepted request ends before it appears. Always handle the promise(s) you consume. No dynamic `updateDialog()` API exists; loading/disabled action flags belong to the initial request. See [complete API contract](docs/API_CONTRACT.md) and [exported TypeScript types](src/v2/api.types.ts).

<details>
<summary><strong>Original Burnt APIs and demos</strong></summary>

Existing `toast()` and `alert()` use the original renderer. Plain legacy `dialog()`, `confirm()` and `prompt()` calls retain the legacy path; explicitly pass v2-only options such as `theme` or use `showDialog()` for the new renderer. A global theme alone does not switch a legacy call to v2.

```tsx
Burnt.toast({
  id: "saved",
  title: "Burnt installed.",
  preset: "done",
  message: "See your downloads.",
  duration: 2,
});

Burnt.alert({
  title: "Done!",
  preset: "done",
  duration: 2,
});

const reason = await Burnt.prompt({
  title: "Add a note",
  multiline: true,
  required: true,
  maxLength: 500,
});

await Burnt.dismissAllAlerts();
```

Legacy iOS uses SPIndicator/SPAlert; Android uses ToastAndroid for legacy notifications; legacy web uses Sonner. iOS supports original custom SF Symbol icons and loading alerts.

Original upstream demos (not v2 recordings):
- [Alerts](https://user-images.githubusercontent.com/13172299/202289223-8a333223-3afa-49c4-a001-a70c76150ef0.mp4)
- [Toasts](https://user-images.githubusercontent.com/13172299/231801324-3f0858a6-bd61-4d74-920f-4e77b80d26c1.mp4)
- [Web](https://user-images.githubusercontent.com/13172299/236826405-b5f423bb-dafd-4013-a941-7accbea43c14.mp4)
- [Modal presentation](https://user-images.githubusercontent.com/13172299/231801096-2894fbf3-4df7-45d7-9c72-f80d36fd45ef0.mp4)

</details>

## Verification & compatibility

The project distinguishes implementation, automated checks and actual device evidence.

| Evidence | Recorded result |
|:--|:--|
| JS contract + examples | [45/45 tests, 7 suites; package build and example typecheck PASS](https://github.com/caglar09/burnt/actions/runs/46745757055) at `7457c54` |
| Swift & Kotlin renderer policy | [Both PASS](https://github.com/caglar09/burnt/actions/runs/46743794254) at `fb105ae`, includes 9 viewport cases and 900-height sweep per platform |
| Native coordinator | [Swift/Kotlin lanes and Android SDK compile PASS](https://github.com/caglar09/burnt/actions/runs/46743794255) at `fb105ae`; UIKit check pending at inspection |
| Android smoke | [Android native smoke job PASS](https://github.com/caglar09/burnt/actions/runs/46745757182) at `7457c54`; iOS job pending at inspection |
| Behavior Lab device scenarios | 24 guided scenarios implemented; device PASS/FAIL matrix pending |
| Release & performance | Part 08 pending; no production benchmark or modern architecture compatibility claim |

The maintained example uses Expo SDK 47 / React Native 0.70.5. That is the existing test host, **not a required SDK pin for all consumers**. The fork's full modern Expo/bare RN, iOS/Android device, accessibility, resource shrinking and release performance matrix remains open.

## Documentation

| Guide | What it covers |
|:--|:--|
| [Architecture](docs/ARCHITECTURE.md) | Native host ownership, coordinator and renderer separation |
| [API contract](docs/API_CONTRACT.md) | Handles, options, events, errors and versioned schema |
| [Theme contract](docs/THEME_CONTRACT.md) | Design tokens, registry and validation |
| [Overlay lifecycle](docs/OVERLAY_LIFECYCLE.md) | Concurrency, suspension, cleanup and races |
| [Theme Lab guide](docs/THEME_LAB_GUIDE.md) | Customization examples and bundled resources |
| [Compatibility matrix](docs/COMPATIBILITY_MATRIX.md) | Verified vs pending platform coverage |
| [Performance requirements](docs/PERFORMANCE_REQUIREMENTS.md) | Measurement plan and targets, not measured claims |
| [Project state](docs/PROJECT_STATE.md) | Implementation progress, decisions and test evidence |
| [Master plan](docs/MASTER_PLAN.md) | Eight-part development roadmap |

## Contribute

```bash
yarn install
yarn build
yarn test --watch=false --runInBand
./node_modules/.bin/tsc -p example/tsconfig.lab.json
```

Keep changes library-only, preserve legacy behavior, and record actual verification evidence. Read [AGENTS.md](AGENTS.md) and the [acceptance criteria](docs/ACCEPTANCE_CRITERIA.md) before making native changes.

## Credits & license

This enhanced fork builds on [nandorojo/burnt](https://github.com/nandorojo/burnt) by Fernando Rojo, with thanks to Tomasz Sapeta and the Expo Modules team. The legacy paths use [SPIndicator](https://github.com/ivanvorobei/SPIndicator), [SPAlert](https://github.com/sparrowcode/AlertKit) and [Sonner](https://github.com/emilkowalski/sonner).

Released under the [MIT License](LICENSE).

<div align="center">

**Native UI. Your design system. Predictable behavior.**

</div>
