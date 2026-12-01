# Compatibility matrix and evidence

## Baseline facts (at 2b5b4f9649cc6526ca809c3d2ef9ab45252b7d46)
- package 0.12.0, Expo Modules dependency and peer Expo; example Expo SDK 47 / RN 0.70.5.
- iOS podspec includes ExpoModulesCore, SPAlert, SPIndicator; existing Android library uses Expo Modules Gradle.
- Earlier PR #1 had successful legacy JS contract tests, iOS simulator smoke build and Android Burnt Kotlin compile. User reported the initial dialog works; no recorded device matrix. Not evidence of modern RN compatibility.
- Example dependency currently points to a published Burnt version; ensure fixtures actually consume the local fork JS AND native sources before making claims. Current workflows do not prove app release builds or runtime behavior.
- Lockfile/runner versions need reproducibility review; do not disable integrity checks.

## Target matrix (all pending)
| Configuration | Build | Runtime |
|---|---|---|
| Existing legacy example (regression if supported) | pending | pending |
| RN 0.83.x + matching Expo Modules, New Architecture, iOS static frameworks, bare host | pending | pending |
| RN 0.83.x + matching Expo Modules, New Architecture, Android bare host | pending | pending |
| Modern matching Expo SDK development build iOS/Android | pending | pending |
| iOS simulator and physical iPhone/iPad, minimum and current supported OS | pending | pending |
| Android emulator and physical device, minimum and recent supported API incl. low-memory | pending | pending |
| Android release minification/resource shrink | pending | pending |
| Missing/older native module, web legacy paths | pending | pending |

Part 01 selects exact RN patch, Expo SDK/Core versions and supported OS ranges using official compatibility docs at implementation time. Do not imply support for all RN versions or architectures. Modern RN New Architecture and old architecture compatibility are separate claims; if old architecture is not supported by a selected RN version, test applicable older host separately or document limitation. Expo Go cannot load a custom native fork unless bundled; use development build. Bare app fixture is generic and contained in this repository. No consumer repository work.

## Build/test recording
Pin versions, toolchain, lockfiles, install commands and native autolinking path; exercise debug AND release, static frameworks on iOS, minification/shrinking on Android, local package/tarball installation and module discovery. Record artifact/log links, test SHA, OS/architecture, real device vs simulator. Verify exported JS matches native API version. Unavailable host/toolchain is blocker or explicit supported-scope limitation; do not mark verified.

Reference docs to consult: https://docs.expo.dev/bare/installing-expo-modules/ ; https://docs.expo.dev/versions/latest/ ; https://reactnative.dev/docs/turbo-native-modules-introduction ; https://developer.apple.com/documentation/uikit/uiwindow ; https://developer.android.com/reference/android/view/WindowManager.LayoutParams .

## Historical Part 01 candidate stack (retired 2026-12-01)
Target selected from https://raw.githubusercontent.com/expo/expo/sdk-55/packages/expo/package.json and bundledNativeModules.json: Expo 55.0.32, RN 0.83.10, React 19.2.0, Expo Modules Core 55.0.27, build-properties 55.0.18. Exact npm availability and lock resolution still NOT RUN. Node 22.16.0/npm 10.9.2, JDK 17 candidate; native toolchain versions and OS support remain unverified. SDK 55 / RN 0.83 New Architecture only. Legacy SDK 47 example retained separately; no new support claim.

Expo fixture: fixtures/foundation-expo; local tarball only, static frameworks and Android release shrinking configured. Independent bare RN CLI bootstrap and manual integration instructions in fixtures/foundation-bare; no completed bare native project or native build evidence yet. Candidate CI in .github/workflows/foundation-compatibility.yml. Android library still uses legacy Expo Gradle helper (present on upstream SDK 55 branch); added namespace and guard for absent AGP 8 release component. Whether the modern Expo plugin is required remains a build gate. No SDK/min OS floor change asserted.

## Part 05 observed evidence (2026-12-01)
Standalone host typechecks on iOS simulator SDK and Android API 35 passed at 09526ac ([run](https://github.com/caglar09/burnt/actions/runs/46701765253)). Modern Expo fixture failed frozen install ([run](https://github.com/caglar09/burnt/actions/runs/46701812054)); Part 05 native smoke PR jobs cancelled. No modern release/runtime support established. Part 06 changes require new build evidence.

## Maintained example
Only `example/` is maintained; use the dependencies and native projects already present there. No forced SDK upgrade or independent fixed-version fixture. All legacy and v2 samples run in the same app. Native linking/shrink and UI evidence pending. Modern Expo/bare support remains unverified. See THEME_LAB_GUIDE.md.


> Maintainer scope update (2026-12-01): `example/` is now the only maintained example. The separate fixed-version Foundation Expo/bare fixtures and their dedicated CI were removed. Earlier fixture references/results are historical, not current commands or successful compatibility evidence. Use [example guide](../example/README.md) for current setup. Modern Expo/bare verification remains NOT RUN; G1/G2 stay open.
