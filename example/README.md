# Burnt examples

The only maintained example app is this existing Expo project. It uses the versions declared in its package.json and existing lockfiles. No separate Foundation SDK or bare bootstrap, no Expo Go, and no clean prebuild is needed for the checked-in native projects.

## Run
From the repository root:
```sh
yarn install
yarn build
cd example
yarn install
yarn ios
# or: yarn android
# Web legacy regression:
yarn web
```

Use the existing Xcode/Android SDK and simulator/emulator. If Pods need refreshing, run `cd ios && pod install && cd ..` from example. If the existing lockfiles install cleanly, use `yarn install --frozen-lockfile` for reproducible CI. Review lockfile changes instead of silently disabling checks. If a native build fails, retain the exact output; do not install a different Expo SDK to work around it.

Babel aliases `burnt` and `burnt/web` to the repository source; Metro watches the repository and native autolinking uses the local library. The existing registry dependency is retained to avoid changing dependency declarations/lockfiles; verify the native path resolves to this repository (iOS Podfile.lock, Android Gradle project) and check getCapabilities in the example. Rebuild on native source changes.

## Screens
- **Theme Lab:** all theme scopes, dialog variants, toast layouts, prompt/action states, safe resource fallbacks, nested modal/sheet, lifecycle, event metadata, 20 replacements and bounded JS-block probe.
- **Overlay / lifecycle / queue examples:** root and nested RN Modal, position/layer, keyboard/focus and tap counters, both overlay orders, queue policies/overflow, persistent update and exact handles, resume/dismiss and event history.
- **Legacy API examples:** existing confirm/prompt, dialog-over-dialog, toast/alert/loading/custom icons and modal regression.
- Home: getCapabilities for actual native binary. Missing/older binary and web may reject v2 intentionally; no fabricated support flags.

Optional resources from this directory before building:
```sh
python3 resources/install.py --platform ios
python3 resources/install.py --platform android
```
iOS resource installation updates the local Xcode project and plist; Android generates drawable/font/keep XML. The installer checks pinned resource digests, not Expo versions. Review generated files before committing. See [resource guide](resources/README.md).

## Tests
From repository root:
```sh
yarn build
yarn test --watch=false --runInBand
./node_modules/.bin/tsc -p example/tsconfig.lab.json
```
See [Theme Lab guide](../docs/THEME_LAB_GUIDE.md), [acceptance criteria](../docs/ACCEPTANCE_CRITERIA.md) and [compatibility matrix](../docs/COMPATIBILITY_MATRIX.md). No claim of modern Expo/bare support, release performance, or device test PASS without actual evidence.
