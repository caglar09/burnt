# Burnt — bare React Native host

This separate sample is Expo-free. It installs the packed local SDK and uses React Native CLI autolinking, not Babel aliases or Expo prebuild.

## Run from a fresh checkout

```sh
git checkout feat/expo-free-native-module
yarn install
bash example-bare/prepare.sh
cd example-bare
npm run android
# iOS:
cd ios && pod install && cd ..
npm run ios
```

The first preparation generates the official RN 0.83.10 CLI native template, copies the existing Theme Lab / Behavior Lab / Legacy screens into this independent package, builds and packs the checked-out SDK, installs the archive, checks its full npm dependency graph for Expo, verifies both autolinking entries, and typechecks. Generated native folders and copied screens are intentionally not tracked, and existing native folders are not overwritten. RN 0.83.10 is the fixture's test host only; the SDK does not pin consumers to that version. Use Node >=20.19.4, JDK 17, Android SDK 36 and the template NDK, or a matching Xcode/CocoaPods environment. No Expo command is needed.

Re-run prepare after SDK or shared example source edits; native changes require rebuilding the app. No root Metro aliases; the installed archive is the sole SDK implementation. The generated lockfile is local evidence and should be reviewed if dependencies change.

## Tests

Open Native connection, check API and schema 2 and all v2 capabilities. Theme Lab and the 24 Behavior Lab cases run against the installed package. Run both platforms and record actual visual/focus/gesture observations. Default icons and system fonts are available; optional native asset/font resources need separate bundling in the generated bare app (not currently installed by this script).

## Integration status

This branch replaces Expo Modules with React Native's native-module adapter (RCTEventEmitter / ReactContextBaseJavaModule) and uses New Architecture interop in the 0.83 test host. It is not yet a Codegen TurboModule implementation. Runtime/device, release and cross-version checks must pass before a production support claim. The original Expo implementation is preserved on feat/part-07-theme-lab.
