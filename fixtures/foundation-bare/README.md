# Independent bare React Native fixture (bootstrap, not verified)

This is intentionally separate from Expo prebuild. Generate an RN CLI app using the exact RN patch, integrate Expo Modules into the existing native projects, and use a local Burnt tarball. The generated native sources and lockfile must be reviewed and committed before the fixture counts as reproducible. Do not run Expo prebuild on this fixture.

```sh
# from repo root, after frozen root dependency installation
bash fixtures/foundation-bare/bootstrap.sh
cd fixtures/foundation-bare/BurntBare
```

Follow the Expo SDK 55-specific native diffs (not the current latest SDK):
https://docs.expo.dev/bare/installing-expo-modules/
https://docs.expo.dev/bare/upgrade/
Ensure Expo 55.0.32, Expo Modules Core 55.0.27, RN 0.83.10 and React 19.2.0 remain exact; do not use an installer that silently changes SDK/RN. Configure use_frameworks! :linkage => :static in the iOS Podfile with the matching Expo integration and use New Architecture. Retain the RN CLI entry point. Then:
```sh
(cd android && ./gradlew :app:assembleDebug :app:assembleRelease --no-daemon --stacktrace)
# macOS:
(cd ios && pod install)
xcodebuild -workspace ios/BurntBare.xcworkspace -scheme BurntBare -configuration Debug -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
xcodebuild -workspace ios/BurntBare.xcworkspace -scheme BurntBare -configuration Release -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
```
Check legacy calls, dialogs, text inputs and RN Modal. The Android banner probe is in the Expo fixture; bare runtime testing still required. Bootstrap/install/native wiring/builds are NOT RUN, and manual integration remains a blocker. Record actual resolved versions, lockfiles, native diff and build/runtime evidence.

## Theme Lab
The bootstrap copies App.js, ThemeLab.tsx and themeLabExamples.ts into the generated independent bare app. Once manual Expo Modules integration is complete, run the fixture resource installer from repository root with `--app-dir fixtures/foundation-bare/BurntBare --platform android` or `--platform ios` (see ../foundation-expo/resources/README.md). Tap Open Theme Lab in the rebuilt app. No completed bare build evidence yet.
