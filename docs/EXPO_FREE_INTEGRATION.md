# Expo-free integration

**Scope:** library only; separate branch from 0f8aca8. No merge, npm publish or consumer app changes.

## Implementation
- React Native module adapter on iOS: RCTEventEmitter Objective-C boundary to Swift BurntNativeCore. React Native promises, namespaced events, main queue and invalidate cleanup.
- Android ReactPackage / ReactContextBaseJavaModule, React Native WritableMap conversion, UI-thread dispatch and invalidation. No special permissions.
- Native legacy options/completions converted to plain platform types, no Expo Record/Promise/Enumerable. Preserve legacy SPIndicator/SPAlert and ToastAndroid paths.
- TypeScript uses React Native NativeModules/TurboModuleRegistry lookup and NativeEventEmitter, conservative capabilities from native constants. No Expo requires, including optional dynamic imports that Metro might resolve.
- Pod depends on React-Core; Android depends on react-android. Package peers React/RN only; plain TypeScript/Jest tooling.
- Existing custom renderers, lanes, viewport, descriptor and coordinator algorithms remain unchanged. Internal Android package name is historical, not an Expo dependency.

## Deliberate compatibility decision
Initial adapter uses RN's legacy NativeModule API with New Architecture interop, not generated TurboModule glue. This is a narrower, testable Expo-removal step. A pure Codegen TurboModule and its event API may be a later migration, with separate verification. See https://reactnative.dev/docs/legacy/native-modules-intro and https://reactnative.dev/docs/the-new-architecture/native-modules-lifecycle. No promise of compatibility with all RN versions or builds that disable/remove interop.

## Independent sample
example-bare/package.json contains no Expo dependency and uses RN 0.83.10 / React 19.2.0 as its own validation host. prepare.sh creates official CLI native projects when absent, copies shared screens (no source alias), packs library, installs actual archive, checks npm graph, autolink and TypeScript. Existing example is historical on this branch; the Expo implementation stays on the original branch. Generated native projects are not committed; no Expo prebuild. Optional font/icon resources not yet automated for bare.

## Gates (pending at implementation)
- JS build and Jest; static no-Expo checks.
- Actual package archive installation, dependency audit, autolink and modern sample typecheck.
- Android :app:assembleDebug, iOS pod install and simulator build. No mocked native build result.
- Run V2 READY, Theme Lab, 24 Behavior Lab scenarios and Legacy API on both platforms. Check exact instance lifecycle, UI/focus/gesture semantics, reload cleanup. Device results NOT RUN.
- Release builds, compatibility and performance pending. Existing root lockfile needs refresh/review; initial CI installs without frozen lock as previous root workflow. No production support claim or gate closure.

[CI](../.github/workflows/example-app.yml) · [Example app](../example/README.md). The separate `example-bare` host described above was folded into `example/` (ADR-043).
