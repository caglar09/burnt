# Foundation compatibility fixture (candidate, not verified)

Target Expo SDK 55.0.32 / React Native 0.83.10 / React 19.2.0 / Expo Modules Core 55.0.27 (SDK 55 upstream branch metadata). New Architecture only in RN 0.83. Node 22.16.0, npm 10.9.2, JDK 17; iOS uses static frameworks. Exact Xcode/Gradle/SDK and lockfile evidence pending. No Expo Go.

From repository root:
```sh
corepack yarn@1.22.22 install --frozen-lockfile
bash fixtures/foundation-expo/prepare.sh
cd fixtures/foundation-expo
npx expo prebuild --clean --platform android --no-install
(cd android && ./gradlew :app:assembleDebug :app:assembleRelease --no-daemon --stacktrace)
# On macOS:
npx expo prebuild --clean --platform ios --no-install
(cd ios && pod install)
xcodebuild -list -workspace ios/BurntFoundation.xcworkspace
# Use actual workspace/scheme printed by xcodebuild:
xcodebuild -workspace ios/BurntFoundation.xcworkspace -scheme BurntFoundation -configuration Release -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build
```

Record debug and release app build results separately. Use a custom development/native build (not Expo Go). Check autolinking output, inspect packaged JS/native files and confirm the expected API with the fixture. A checked-in generated package-lock is still required before declaring reproducibility. If the tarball changes, regenerate the lock intentionally with npm install --package-lock-only and inspect the diff.

## Runtime cases (all NOT RUN)
Test Android Activity/root, RN Modal, nested RN Modal, IME with focused text input, outside taps, banner tap, opening a later modal while banner visible, background/foreground, rotation and cleanup. For each record OS/API/device, build type and actual z-order/focus/touch outcome. A successful showAsync response only proves attachment, not ordering. The probe uses a public Activity Dialog with NOT_FOCUSABLE and NOT_TOUCH_MODAL; it deliberately does not solve later-modal reordering. If layering fails, stop G1 and evaluate explicit modal host attachment or PopupWindow; no reflection or overlay permission.

On both platforms test legacy toast/alert/dismiss, confirm cancellation, prompt required/empty result, back, and modal interaction. Record missing/older binary via separate builds or JS mocks; do not claim web regression from a native build. Independent bare bootstrap in ../foundation-bare still needs native integration and verification (do not count Expo prebuild as bare RN). CI candidate: .github/workflows/foundation-compatibility.yml; upload generated lockfiles/metadata for review, not evidence until actual runs pass.

## Part 03 internal coordinator probe
The fixture includes V2 coordinator controls in root/Modal/nested Modal panels, layer and position toggles, persistent same-ID replacement, update, queue stress and event history. See ../../docs/PART_03_VERIFICATION.md for actual manual checks. This was the Part 03 probe contract; the current candidate binary exposes implemented v2 methods. Probe tests do not certify runtime behavior.

## Parts 04/05 public custom renderer controls
Use custom V2 dialog/prompt and custom banner/persistent pill/update/dismiss controls in root/Modal/nested Modal panels. Public capability flags in the candidate binary identify implemented methods, not verified host coverage. See ../../docs/PART_04_VERIFICATION.md and ../../docs/PART_05_VERIFICATION.md. Keep probe history free of prompt results when capturing evidence.

## Theme Lab (Part 07)
After native generation, install optional generic resources with `python3 resources/install.py --platform android` or `--platform ios` (macOS/CocoaPods). Run a native development build and tap **Open Theme Lab**. See [guide](../../docs/THEME_LAB_GUIDE.md), [resources](resources/README.md) and [verification](../../docs/PART_07_VERIFICATION.md). Do not treat source tests as native runtime evidence. Root frozen lockfile issue remains open.
