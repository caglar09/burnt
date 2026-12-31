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
- **Behavior Lab:** 24 guided native test scenarios, grouped into seven behavior categories plus Diagnostics. Each test has its own configuration, purpose, instructions, expected outcome, live checks, actual event metadata and reset. Visual observations are separate from automatic checks.
- **Legacy API examples:** existing confirm/prompt, dialog-over-dialog, toast/alert/loading/custom icons and modal regression.
- **Auto Suite:** one-tap automatic checks (queued default toasts, queue limit and expiry, update, replace, dialog dismiss/reject), a tapped dialog action and a persistent wide toast for rotation.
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

## Troubleshooting V2 BLOCKED
Check Native connection → Inspect native methods / JSON. A missing capability descriptor or missing showDialogV2/showToastV2 means the installed binary cannot prove v2 support. Legacy SDK uses the Expo event wrapper; modern modules use direct subscriptions. Rebuild the local native binary (Metro reload alone cannot add a native constant or method); turn off remote JS debugging. Stop other Metro servers and start the example from this directory. If still blocked, share the method inventory and capability source, plus the exact Xcode/Gradle build output. Theme Lab → Diagnostics and Overlay → Diagnostics show timestamped error/event entries and a selectable report. Native debug logs may contain additional underlying exceptions; do not share real prompt values. No Expo upgrade or clean prebuild required.

## Dialog overflow checks
Theme Lab → Preview → Scroll & keyboard: 12-field mixed form, all six keyboard types, long textarea (END OF TEXTAREA), validation scroll to first error. Long content includes numbered paragraphs and END OF CONTENT. Theme → max height and scrollable let you exercise constraints with standard/watermark/leading. Ordinary overflow scrolls only the body; the title and actions stay fixed. Select 8 actions / constrained height fallback and max height 50% to exercise whole-card fallback. No new theme token. Rebuild native app after renderer edits; see [verification matrix](../docs/PART_04_VERIFICATION.md).

## Behavior Lab
Choose a category, open a test card and select Run test. RN Modal / Nested RN Modal scenarios open the required host first, then run inside it. Queue tests require the indicated Continue actions. Lifecycle tests require real Home/background and same-app return. CHECK means the automatic phase passed but manual observation is still needed; record Observed PASS or FAIL only after checking the screen. Stop / reset drains both native lanes and cancels the current session. Diagnostics has a selectable metadata-only report; results live in memory for this visit, not persisted. Native event checks do not establish actual window ordering, timing, keyboard visibility or device performance. No native source or dependencies changed for this redesign.
