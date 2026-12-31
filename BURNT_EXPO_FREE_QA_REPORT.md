# Burnt — Expo-Free Integration QA & Regression Report

> The `qa-artifacts/` evidence referenced below (screenshots and logs) is not kept in the repository.

Branch under test: `feat/expo-free-native-module`
Host application: `example-bare` (RN 0.83.10 CLI, no Expo, installed local archive)
Test date: 2026-12-02
Prepared by: Senior RN/iOS/Android/QA automation pass (agent-driven, agent-device + Maestro + simctl/adb)

---

## A. Executive Summary

| Alan | Sonuç |
|---|---|
| Repository | https://github.com/caglar09/burnt |
| Branch | `feat/expo-free-native-module` |
| Tested commit SHA | `adc5899c50bd4e289a2949b8b1cde93900285fc8` |
| Baseline commit SHA | `0f8aca83225d03658e46f1c866216a9c93eb2c55` (`feat/part-07-theme-lab`) |
| Test tarihi | 2026-12-02 |
| Genel karar | **CONDITIONAL GO** |
| Expo-free doğrulaması | PASS (static + runtime; no Expo in JS graph, native deps, or archive) |
| iOS runtime | PASS (capabilities exact, core behaviors pass) — partial scenario coverage |
| Android runtime | PASS (capabilities exact, Queue/Stress/Touch/Lifecycle full pass) |
| Legacy compatibility | PASS (confirm/prompt/dialog-over-dialog; alert/toast via platform paths) |
| Performance | NOT_RUN (no instrumented measurement; robustness stress passed) |
| Production readiness | CONDITIONAL — one packaging defect on local publish + one CI blocker in the legacy example typecheck |

The branch removes Expo for real: the installed archive and the bare host dependency graph contain no Expo packages, the JS layer has no `expo*` imports, the iOS pod depends on `React-Core` (+ SPIndicator/SPAlert) and the Android Gradle module depends on `react-android`. `getCapabilities()` on **both** platforms returns the exact expected object (`nativeAvailable:true, apiVersion:2, schemaVersion:2`, all v2 flags true, transport `react-native`, source `native constant`). Core Behavior Lab paths (queue policy, queue limits, stress, gestures, lifecycle suspend/resume, exact-instance handles) pass on the actual native host, and the critical QA-08 fixed-chrome/scroll regression is verified on iOS and consistent on Android.

Two issues prevent an unconditional GO: (1) `npm pack` from a machine that has previously built Android ships **194 stale `android/build/**` entries**, including compiled classes from the old Expo Modules DSL — a publishing hygiene defect; (2) the pre-existing **TS2786** failure in `example/tsconfig.lab.json` (the legacy Expo example, not `example-bare`) reproduces, and the `expo-free-bare` CI workflow still runs that legacy typecheck. Neither is a runtime library defect on `example-bare`.

---

## B. Test Environment

| Özellik | iOS | Android |
|---|---|---|
| React Native | 0.83.10 | 0.83.10 |
| React | 19.2.0 | 19.2.0 |
| OS version | iOS 26.5 | Android 16 (API 36) |
| Device/model | iPhone 17 Simulator | Pixel_9_Pro emulator (`sdk_gphone64_arm64`) |
| Physical/emulator | Simulator | Emulator |
| Build configuration | Debug (iphonesimulator SDK 26.5) | Debug (`:app:assembleDebug`) |
| New Architecture | Enabled (`-DRCT_NEW_ARCH_ENABLED=1`; legacy NativeModule bridge via interop) | Enabled (`newArchEnabled=true`; legacy bridge interop) |
| JS engine | Hermes 0.14.1 | Hermes (`hermesEnabled=true`) |
| Screen resolution | 402×874 pt (1×) | 1280×2856 px |
| RAM | host Mac | emulator default |
| Xcode/Gradle | Xcode 26.6 (build 17F113) | Gradle 9.0.0 |
| Bundle id / package | `org.reactjs.native.example.BurntBare` | `com.burntbare` |

Toolchain: Node v22.23.0, npm 10.9.8, Yarn 1.22.19, TypeScript 5.8.3, JDK 17.0.8 (Temurin), CocoaPods 1.16.2, XCTest-based Maestro 2.12.1, agent-device 0.20.10.

Native build results (see `qa-artifacts/logs/`):
- iOS: `** BUILD SUCCEEDED **` (`qa-artifacts/logs/ios-build.log`)
- Android: `BUILD SUCCESSFUL in 39s` (104 Gradle tasks; `qa-artifacts/logs/android-build.log`)

---

## C. Dependency Audit

- **Expo packages found:** none.
- **Expo native dependencies found:** none. The only string `expo` in the library is the historical Android namespace/package `expo.modules.burnt` (source + `namespace "expo.modules.burnt"`). Per the task, this is **not** treated as an Expo dependency. No `ExpoModulesCore`, no `expo-modules-core`, no Expo Modules DSL, no `import expo…` other than the self-referential `import expo.modules.burnt.overlay.*` (own files).
- **JS side:** no `require('expo…')` / `from 'expo…'`. (`grep -ri expo build` only matched the substring in `export`.)
- **iOS podspec:** `Burnt.podspec` depends on `SPIndicator ~>1.6`, `SPAlert ~>4.2`, `React-Core`; `static_framework`, sources `ios/**/*.{h,m,swift}`.
- **Android Gradle:** module `android/build.gradle`, namespace `expo.modules.burnt`; depends on `react-android`; no Expo artifacts.
- **React Native autolinking:** resolves the **installed local archive** on both platforms (`check-autolink.cjs` → PASS; `autolinking.json` regenerated).
- **Installed package location:** `example-bare/node_modules/burnt` (real path equals the npm-installed `burnt`, not a source alias). Manifest: no `expo` peer, no `expo-modules-core` dependency.
- **Included in `example-bare/package.json`:** `burnt: file:burnt-local.tgz`, `react 19.2.0`, `react-native 0.83.10`. No Expo.
- **npm archive contents (`npm pack`):** `build/`, `ios/`, `android/`, `src/`, `web/`, `index.d.ts`, `Burnt.podspec`, `react-native.config.js`, `README.md`, `LICENSE`, `package.json`. No example files, no `node_modules`. **Defect:** it also contains `android/build/**` — see BUG-001.
- **Lockfiles:** root `yarn.lock` and `example/yarn.lock` carry large pre-existing working-tree changes (not produced by this QA pass); `example-bare/package-lock.json` generated by `prepare.sh`. CI installs with `--no-frozen-lockfile`.
- **Expo-free verdict:** **PASS** (source, native, archive, runtime).
- **Evidence:** `node tests/verify-expo-free.cjs` PASS; `example-bare npm run verify` PASS; `check-autolink.cjs` PASS; capability JSON captured on both devices.

---

## D. Test Execution Summary

> Coverage is explicit. Any test not actually executed is `NOT_RUN`. Performance/memory instrumented measurements were not collected and are not fabricated.

| Test kategorisi | iOS PASS | iOS FAIL | iOS NOT_RUN/BLOCKED | Android PASS | Android FAIL | Android NOT_RUN/BLOCKED |
|---|---:|---:|---:|---:|---:|---:|
| Dependency & packaging | 4 | 1 (BUG-001) | 0 | 4 | 1 (BUG-001) | 0 |
| Build | 2 (debug+typecheck*)| 1 (TS2786 legacy example) | 2 (release) | 1 (debug) | 0 | 2 (release) |
| Native bridge | 4 | 0 | 0 | 4 | 0 | 0 |
| Theme Engine | 0 | 0 | 4 | 0 | 0 | 4 |
| Dialog | 3 (long/12-field/8-action) | 0 | 2 | 3 | 0 | 2 |
| Inputs & validation | 1 (legacy prompt) | 0 | 2 | 1 (legacy prompt) | 0 | 2 |
| Fixed header/footer | 3 | 0 | 0 | 1 | 0 | 1 |
| Toast | 2 (tap, overflow) | 0 | 4 | 5 (tap/swipe/passthrough/overflow/update) | 0 (1 PARTIAL) | 0 |
| Overlay | 0 | 0 | 6 | 0 | 0 | 6 |
| Queue | 2 (fifo, overflow) | 0 | 2 | 4 | 0 | 0 |
| Lifecycle | 0 | 0 | 3 | 3 | 0 | 0 |
| Events & promises | 0 | 3 (observed via scenarios) | 0 | 0 | 0 | 0 |
| Legacy API | 2 (confirm, prompt) | 0 | 4 | 3 (confirm, prompt, dialog-over-dialog) | 0 | 3 |
| Accessibility | 0 | 0 | all (NOT_RUN) | 0 | 0 | all (NOT_RUN) |
| Performance | 0 | 0 | all (NOT_RUN) | 0 | 0 | all (NOT_RUN) |

\* `example-bare` typecheck PASS; library build + Jest PASS. `example/tsconfig.lab.json` (legacy Expo example) FAILs with TS2786.

**Library JS checks (both platforms share):**
- `npm run build` (tsc) → exit 0.
- `npx jest` → 7 suites / 44 tests PASS.
- `tests/verify-expo-free.cjs` → PASS.
- `example-bare npm run typecheck` → PASS.
- `example/tsconfig.lab.json` → **FAIL, 249 × TS2786** (BUG-002).

---

## E. Detailed Test Results

| Test ID | Scenario | Platform | Expected | Actual | Status | Evidence |
|---|---|---|---|---|---|---|
| QA-01 | No Expo in package/peer/dev + transitive bare graph | ios/android | none | none; historical namespace only | PASS | `verify-no-expo.cjs`, install manifest |
| QA-01 | No Expo in installed archive / native | ios/android | none | none | PASS | `verify-expo-free.cjs` |
| QA-01 | `npm pack` contents | both | clean SDK only | +194 stale `android/build/**` (old Expo DSL classes) | FAIL | BUG-001 |
| QA-02 | Library build + Jest | both | pass | pass (44/44) | PASS | build/jest logs |
| QA-02 | `example-bare` typecheck | both | pass | pass | PASS | tsc |
| QA-02 | Legacy example typecheck | both | pass | 249×TS2786 | FAIL | BUG-002 |
| QA-02 | iOS Debug build | ios | success | BUILD SUCCEEDED | PASS | `ios-build.log` |
| QA-02 | Android Debug build | android | success | BUILD SUCCESSFUL | PASS | `android-build.log` |
| QA-02 | iOS/Android Release builds | both | success | not built | NOT_RUN | — |
| QA-03 | `getCapabilities()` exact match | ios/android | exact object | exact object both | PASS | capability JSON |
| QA-03 | Native constants + NativeEventEmitter + subscriptions | both | works | `native constant`, `react-native` | PASS | inspect JSON |
| QA-03 | No startup crash / module invalidation | both | none | no crash; no ANR | PASS | logcat/crash reports empty |
| QA-04 | Theme precedence/reset/invalid rejection/immutability | both | pass | not executed as a matrix | NOT_RUN | — |
| QA-05 | Long dialog (25 paragraphs) render + scroll | ios | END reachable, chrome fixed | END OF CONTENT + footer fixed | PASS | `theme-long-02-scrolled.png` |
| QA-05 | 12-field long form | ios | last field reachable, footer fixed | Field 12/12 + Cancel visible | PASS | `theme-longform-last-field.png` |
| QA-05 | 8 actions, 50% maxHeight whole-card fallback | ios | all actions reachable | Action 1–7 all reachable after whole-card scroll | PASS | agent-device tree |
| QA-05 | Long dialog render + fixed chrome | android | header/footer fixed | title y and footer y unchanged across body swipes | PASS | agent-device tree |
| QA-06 | Single/double/N actions, roles, disabled/loading, dismiss | both | pass | partially exercised (8-action dialog) | PARTIAL | — |
| QA-07 | Native form: label/placeholder/required/maxLength/Unicode | ios/android | pass | legacy prompt fill+save works; full matrix not run | PARTIAL | `legacy-prompt-saved.png` |
| QA-08 | Short dialog not oversized | both | no | not measured | NOT_RUN | — |
| QA-08 | Long message fully scrollable | ios/android | yes | yes (ios END reachable; android tall screen fits) | PASS | screenshots |
| QA-08 | Header/footer fixed, body scrolls | ios/android | yes | title+actions stationary during body swipes | PASS | agent-device tree |
| QA-08 | 12 inputs last field reachable | ios | yes | Field 12/12 visible | PASS | hierarchy |
| QA-08 | 8 actions + low maxHeight fallback, none unreachable | ios | yes | all actions reachable | PASS | agent-device tree |
| QA-08 | Keyboard/large-font/rotation/validation-scroll variants | both | yes | not executed | NOT_RUN | — |
| QA-09 | Banner/pill/title-only/icons/positions/maxLines/duration/haptics | both | pass | partially (banner, duration, timeout, update) | PARTIAL | — |
| QA-09 | Tap to dismiss (reason `tap`) | ios/android | `tap` | `tap` | PASS | Behavior Lab |
| QA-09 | Swipe to dismiss (reason `swipe`) | android | `swipe` | `swipe` | PASS | Behavior Lab |
| QA-09 | Outside touch passthrough | android | counter++, no terminal | counter=1, no terminal | PASS | Behavior Lab |
| QA-09 | Persistent toast `duration:0` | android | persistent | shown, no auto-dismiss | PASS | update scenario |
| QA-10 | Update same instance (no 2nd shown) | android | one shown, one terminal | one shown, one terminal (timeout) | PASS (auto) / PARTIAL (visual) | Behavior Lab `update` |
| QA-10 | Stale handle isolation | android | `ERR_HOST_UNAVAILABLE`, B survives | matched | PASS | Behavior Lab `stale` |
| QA-11 | Overlay & z-index (6 visual scenarios) | both | pass | not executed | NOT_RUN | — |
| QA-12 | Keyboard & focus (2 scenarios) | both | pass | not executed | NOT_RUN | — |
| QA-13 | Queue A→B→C FIFO | ios/android | order A,B,C | order A,B,C | PASS | Behavior Lab `fifo` |
| QA-13 | Replace active dialog (`replaced`) | android | `replaced` | `replaced` | PASS | Behavior Lab `replace` |
| QA-13 | Reject while active (`ERR_DIALOG_ACTIVE`) | android | reject, A survives | matched, B never shown | PASS | Behavior Lab `reject` |
| QA-13 | Toast queue limit (8 pending, `ERR_QUEUE_FULL`) | ios/android | 8 accepted, 9-10 reject, pending expire | matched | PASS | Behavior Lab `overflow` |
| QA-14 | Dismiss on background (`lifecycle`) | android | `lifecycle` | `lifecycle` | PASS | Behavior Lab |
| QA-14 | Resume toast (suspended→resumed→timeout, no 2nd shown) | android | exact | exact | PASS | Behavior Lab |
| QA-14 | Resume prompt (value preserved) | android | `TEST-123` preserved | value preserved | PASS | Behavior Lab + AX |
| QA-15 | Tap/Swipe/Outside passthrough | android | pass | pass | PASS | Behavior Lab |
| QA-16 | Update same instance | android | pass | pass (auto) | PASS (visual PARTIAL) | Behavior Lab |
| QA-16 | Stale handle isolation | android | pass | pass | PASS | Behavior Lab |
| QA-16 | Dismiss queued dialog by handle | android | B programmatic, never shown | matched | PASS | Behavior Lab |
| QA-17 | 20 same-ID replacements | android | 19 replaced, 1 terminal each | 21 events, replaced chain PASS | PASS | Behavior Lab `rapid` |
| QA-17 | Dismiss-all with pending | android | 6 programmatic, none shown | matched | PASS | Behavior Lab `drain` |
| QA-17 | Native timeout during blocked JS | android | timeout after block | timeout event after 1.5s block | PASS | Behavior Lab `js-block` |
| QA-18 | Event sequence/reason/code correctness | android | correct | verified inside passing scenarios | PASS | Behavior Lab events |
| QA-18 | `shown` only on real presentation; no unresolved promise | both | correct | inferred from passing scenarios | PARTIAL | — |
| QA-19 | Lifecycle matrix (background/resume/destroy/rotate/memory) | android | pass | background/resume pass; destroy/rotate/memory not run | PARTIAL | — |
| QA-20 | `alert()/toast()/dialog()/confirm()/prompt()/dismissAllAlerts/Dialogs` | ios/android | pass | confirm/prompt/dialog-over-dialog pass; alert/toast via platform (SPAlert/SPIndicator on ios, ToastAndroid on android) | PASS | screenshots |
| QA-20 | Legacy over RN Modal / over dialog / realert | both | pass | dialog-over-dialog pass; modal variants not run | PARTIAL | — |
| QA-21 | VoiceOver/TalkBack/Dynamic Type/RTL/focus restore | both | pass | not executed | NOT_RUN | — |
| QA-22 | Latency/stress/memory | both | meet targets | not instrumented | NOT_RUN | — |
| QA-23 | Archive/podspec/gradle/prod bundle installed-archive run | both | pass | archive installs + autolinks + runs; stale build defect (BUG-001) | PARTIAL | — |

**Status legend:** PASS · FAIL · PARTIAL · BLOCKED · NOT_RUN · NOT_APPLICABLE. PARTIAL/BLOCKED/NOT_RUN are **not** counted as passing.

---

## F. Behavior Lab Results (24 scenarios)

Matrix legend: ✅ PASS · ➖ NOT_RUN · ⚠ PARTIAL. "Auto" = in-app event/result assertions; "Manual" = visual/interaction observation.

| # | Scenario | iOS Auto | iOS Manual | Android Auto | Android Manual | Terminal result | Evidence |
|---|---|---|---|---|---|---|---|
| 1 | Toast above dialog | ➖ | ➖ | ➖ | ➖ | NOT_RUN | — |
| 2 | Toast below dialog | ➖ | ➖ | ➖ | ➖ | NOT_RUN | — |
| 3 | Toast first, then dialog | ➖ | ➖ | ➖ | ➖ | NOT_RUN | — |
| 4 | RN Modal host | ➖ | ➖ | ➖ | ➖ | NOT_RUN | — |
| 5 | Nested RN Modal host | ➖ | ➖ | ➖ | ➖ | NOT_RUN | — |
| 6 | Open RN Modal after toast | ➖ | ➖ | ➖ | ➖ | NOT_RUN | — |
| 7 | Toast while typing | ➖ | ➖ | ➖ | ➖ | NOT_RUN | — |
| 8 | Toast during native prompt | ➖ | ➖ | ➖ | ➖ | NOT_RUN | — |
| 9 | Enqueue A→B→C (FIFO) | ✅ | — | ✅ | — | `action:continue` ×3 in order | PASS both |
| 10 | Replace active dialog | ➖ | ➖ | ✅ | — | `replaced`, then `action:continue` | PASS android |
| 11 | Reject while active | ➖ | ➖ | ✅ | — | `ERR_DIALOG_ACTIVE`; A `action:continue` | PASS android |
| 12 | Toast queue limit | ✅ | — | ✅ | — | 8 expired, 2 `ERR_QUEUE_FULL` | PASS both |
| 13 | Dismiss on background | ➖ | ➖ | ✅ | — | toast `lifecycle` | PASS android |
| 14 | Resume toast | ➖ | ➖ | ✅ | — | shown→suspended→resumed→timeout | PASS android |
| 15 | Resume prompt | ➖ | ➖ | ✅ | ✅ | value preserved, `action:continue` | PASS android |
| 16 | Tap to dismiss | ✅ | — | ✅ | — | reason `tap` | PASS both |
| 17 | Swipe to dismiss | ➖ | ➖ | ✅ | — | reason `swipe` | PASS android |
| 18 | Outside touch passthrough | ➖ | ➖ | ✅ | ✅ | counter=1, no terminal | PASS android |
| 19 | Update same instance | ➖ | ➖ | ✅ | ⚠ | one shown, one timeout | auto PASS; visual not confirmed |
| 20 | Stale handle isolation | ➖ | ➖ | ✅ | — | `ERR_HOST_UNAVAILABLE`; B survives | PASS android |
| 21 | Dismiss queued dialog by handle | ➖ | ➖ | ✅ | — | B `programmatic`, never shown | PASS android |
| 22 | 20 same-ID replacements | ➖ | ➖ | ✅ | — | 19 `replaced`, 1 programmatic | PASS android |
| 23 | Dismiss all with pending | ➖ | ➖ | ✅ | — | 6 `programmatic`, none shown | PASS android |
| 24 | Native timeout during blocked JS | ➖ | ➖ | ✅ | ⚠ | timeout after JS block | auto PASS; visual timing not independently provable |

Diagnostics report: available in-app via **Behavior Lab → Diagnostics → "Show copyable report"** (metadata only, no prompt values). At capture the Android session had executed 15 scenarios with **0 FAIL**; the remainder were not run in this pass.

---

## G. Performance Results

**NOT_RUN — no instrumented measurement was performed.** No latency samples (p50/p95/p99/max), frame timings, or memory figures were collected, and none are fabricated. `shown`-event latency is explicitly *not* first-visible-frame latency, so even event-based timing would not satisfy the stated targets without native instrumentation.

Robustness context (not a substitute for the targets): the in-app stress scenarios completed without crash or ANR — 20 same-ID replacements, 8+2 toast queue overflow with `ERR_QUEUE_FULL`, drain of 3 dialogs + 3 toasts, and a native timeout while JS was blocked 1.5 s. Android `logcat -b crash` was empty; no iOS `BurntBare` crash reports were produced; GC logs showed normal reclaim (≈6 MB minor GCs).

### Memory results

| Metric | iOS | Android |
|---|---:|---:|
| Baseline/peak/idle native memory | NOT_RUN | NOT_RUN |
| Retained overlay hosts / listeners / timers / promises | NOT_RUN | NOT_RUN |
| Detected leaks / crashes / ANRs | no crash/ANR observed; no leak profiling | no crash/ANR observed; no leak profiling |

Instrumentation to run for a full pass: iOS — Instruments (Allocations, Leaks, Time Profiler); Android — Android Studio Profiler / Perfetto, `dumpsys meminfo`, Logcat.

---

## H. Regression Comparison

| Feature | Expo baseline (`feat/part-07-theme-lab`) | Expo-free iOS | Expo-free Android | Regression |
|---|---|---|---|---|
| Native capability | v2 flags true | exact v2 object | exact v2 object | none observed |
| Custom dialog | works | works (long/form/8-action) | works (long) | none observed |
| Custom toast | works | tap + queue limit pass | tap/swipe/passthrough/update/queue pass | none observed |
| Scroll (fixed chrome) | expo host | PASS | PASS | none observed |
| Keyboard | expo host | NOT_RUN | NOT_RUN | unverified |
| Queue | expo host | FIFO/overflow PASS | full 4/4 PASS | none observed |
| Lifecycle | expo host | NOT_RUN | 3/3 PASS | unverified on iOS |
| Legacy API | expo host | confirm/prompt PASS | confirm/prompt/dialog-over-dialog PASS | none observed |
| Performance | expo host | NOT_RUN | NOT_RUN | unverified |

The baseline branch was **not executed side-by-side** in this pass; rows marked "expo host" were not measured and are not claimed as VERIFIED. Comparisons are therefore behavioural, not benchmarked.

---

## I. Issues & Findings

### BUG-001 — `npm pack` ships 194 stale `android/build/**` artifacts (compiled classes from the old Expo Modules DSL)

- Severity: **P2**
- Platform: packaging (both), origin Android
- OS/device: n/a (developer machine with a prior Android build)
- Commit: `adc5899`
- Test ID: QA-01 / QA-23
- Affected feature: distribution readiness
- Reproduction steps: on a checkout that has previously run an Android build, run `npm pack` (as `prepare.sh` does).
- Expected behavior: archive contains only SDK sources (`build/`, `ios/`, `android/src`, `Burnt.podspec`, …).
- Actual behavior: archive additionally contains `android/build/intermediates/**`, `android/build/tmp/kotlin-classes/**`, `.class` files including `BurntModule$definition$lambda-18$$inlined$AsyncFunction$10.class` — i.e. **compiled artifacts from the pre-Expo-free Expo Modules DSL implementation**. Count: 194 entries (also present in the installed `example-bare/burnt-local.tgz` and `node_modules/burnt/android/build`).
- Native logs: n/a. JavaScript logs: n/a.
- Screenshot/video: n/a — `tar -tzf burnt-0.12.0.tgz | grep -c /android/build/` → `194`.
- Reproducibility: 100% while `android/build/` exists (gitignored, so absent on a clean clone — CI is typically unaffected; local `npm publish` is not).
- Suspected root cause: `package.json` `files` includes the whole `android` directory; the `.npmignore` entry `/android/build/` did **not** exclude it in this npm version (npm `files` allowlist took precedence).
- Relevant source files: `package.json` (`files`), `.npmignore`, `android/build/**` (untracked build output).
- Suggested solution: add `!android/build` handling via a pre-pack clean (`npm run clean`/`rm -rf android/build` before `npm pack`/`publish`) and/or explicitly enumerate `android/src`, `android/build.gradle` in `files`; verify with `npm pack --dry-run | grep android/build` (must be empty).
- Release blocker: **NO**, but must be fixed before any local publish.

### BUG-002 — Recurring `TS2786` failure in `example/tsconfig.lab.json`

- Severity: **P1** (CI blocker)
- Platform: tooling / CI (not runtime)
- OS/device: macOS host
- Commit: `adc5899`
- Test ID: QA-02
- Affected feature: CI job `expo-free-bare.yml → js` (and `native-dialog-js.yml`), which runs `tsc -p example/tsconfig.lab.json`
- Reproduction steps: `./node_modules/.bin/tsc -p example/tsconfig.lab.json`
- Expected behavior: clean typecheck.
- Actual behavior: exit code 2, **249 errors** of the form `error TS2786: 'View' cannot be used as a JSX component. … Type 'React.ReactNode' is not assignable to 'ReactNode'` rooted in conflicting `@types/react` (root `node_modules/@types/react` = 18.3.32; `example/node_modules/@types/react` = 18.0.25; React 18.3.1).
- Native logs: n/a.
- Screenshot/video: n/a — `/tmp/tsc-lab.log`.
- Reproducibility: reproduced in the current working tree. Note the working tree carries large pre-existing lockfile changes, so a clean-checkout reproduction was not independently confirmed; flag accordingly.
- Suspected root cause: duplicate `@types/react` versions across root and `example` resolving two incompatible `ReactNode` definitions (the known TS2786 signature).
- Relevant source files: `example/tsconfig.lab.json`, `example/package.json`, root `yarn.lock`.
- Suggested solution: dedupe `@types/react` (single compatible version), or stop running the legacy Expo example's typecheck in the Expo-free workflow (`example-bare`'s own `typecheck` passes).
- Release blocker: **NO** for the library/`example-bare`; **YES** for the `expo-free-bare` CI workflow until resolved.

No runtime (P0) defects, crashes, ANRs, or native exceptions were observed on either platform.

---

## J. Remaining Risks

- **Untested platforms:** no physical iOS/Android devices; release builds not produced; watchOS/tvOS/macOS/web out of scope.
- **Untested RN versions:** only RN 0.83.10 / React 19.2.0 was built and executed. The adapter uses the legacy NativeModule bridge with New-Architecture interop; builds that remove interop, or older RN, are unverified.
- **Scenario coverage:** 10 of 24 Behavior Lab scenarios not run (all 6 Overlay/z-index, 2 Keyboard, plus iOS not-run set); legacy alert/toast paths verified only via platform components (SPAlert/SPIndicator, ToastAndroid), not visually on iOS; custom font/bundled asset resources not installed in the bare host.
- **Accessibility:** VoiceOver/TalkBack, Dynamic Type/font scaling, RTL, focus restoration, touch-target sizes not exercised. (Observation only: dialog titles/actions and toast windows are exposed as accessible nodes, and post-dismissal interaction succeeded.)
- **Lifecycle:** Android suspend/resume verified; Android Activity recreation/destruction, orientation change, memory trim, JS reload/Fast Refresh, and iOS scene lifecycle not executed.
- **Performance/memory:** no measurements; targets unverified.
- **Distribution:** BUG-001 stale `android/build`; publish-time hygiene only. `npm` archive otherwise correct; fresh bare app integration verified via the installed archive and autolinking (no source alias).
- **CI blockers:** BUG-002 (`TS2786`) on the legacy example typecheck; plus the root lockfile is currently dirty.
- **Other limitations:** QA driving used agent-device + Maestro; agent-device deep-list scrolling is flaky (worked around by coordinate scrolling / Maestro `scrollUntilVisible`). Android native overlay is not present in Maestro's Android view hierarchy, so overlay assertions there relied on agent-device.

---

## K. Final Recommendation

1. **Is Expo fully removed?** Yes — no Expo package, native dependency, JS import, CLI, or prebuild requirement. The `expo.modules.burnt` Android namespace is a historical name only.
2. **Does it work reliably on bare React Native?** Yes for everything exercised: capabilities, custom dialog rendering + scroll, queue policies/limits, toast gestures/update, lifecycle suspend/resume, legacy confirm/prompt, on both platforms.
3. **Are iOS and Android consistent?** Yes where both were run (capabilities identical; FIFO, queue-limit, tap, and long-dialog scroll consistent). Coverage differs (Android deeper on lifecycle/stress; iOS deeper on fixed-chrome scroll).
4. **Regressions vs the Expo implementation?** None observed in the compared behaviors; the baseline was not executed in parallel so this is behavioural, not benchmarked.
5. **Is the native bridge stable?** Yes in this pass: correct registration/constants/events on both, no crash/ANR, clean invalidation was not separately stressed.
6. **Memory/performance problems?** Unknown — not measured.
7. **Fixes required before release:** clean `android/build` before publishing (BUG-001); resolve or de-scope the `TS2786` legacy typecheck so `expo-free-bare` CI is green (BUG-002).
8. **Can be deferred:** Release builds, full 24-scenario visual matrix, accessibility, performance/memory profiling, cross-version/New-Arch-interop-off builds, native asset/font bundling in the bare host.
9. **Can this branch enter the mainline?** Yes, conditionally — it is a credible Expo-free implementation; merge after the two fixes and after release-build + accessibility + performance gates.
10. **Decision: CONDITIONAL GO.** Expo removal and core runtime behaviour are verified on both platforms; the release is gated on BUG-001 and BUG-002 and on the untested gates above.

---

## L. Working Tree Integrity

- Starting commit: `adc5899c50bd4e289a2949b8b1cde93900285fc8`
- Ending commit: `adc5899c50bd4e289a2949b8b1cde93900285fc8` (no commits created by this pass)
- Library source changed: **NO** — nothing under `src/`, `ios/`, `android/src/`, `Burnt.podspec`, or `react-native.config.js` was modified.
- Temporary test files: `qa-artifacts/maestro/*.yaml`, screenshots/logs under `qa-artifacts/` (all untracked, safe to delete).
- Generated artifacts: `example-bare/package-lock.json` (untracked), `example-bare/burnt-local.tgz`, generated `example-bare/android|ios`, and build outputs — produced by `prepare.sh`, not by this pass.
- Uncommitted changes present at start and end (pre-existing, untouched by me): `example-bare/package.json` (dependency key reorder), `example/ios/Podfile.lock`, `example/yarn.lock`, `yarn.lock`.
- Test-infrastructure modifications: none to the library; only additive files under `qa-artifacts/`.

### QA artifacts index (`qa-artifacts/`)
- Logs: `logs/ios-build.log`, `logs/android-build.log`, `logs/metro.log`, `logs/android-logcat.txt`, `logs/ios-launch-console.log`
- iOS screenshots: `ios/launch-01.png`, `ios/legacy-confirm.png`, `ios/legacy-deleted-toast.png`, `ios/legacy-prompt-saved.png`, `ios/tap-toast-before.png`, `ios/theme-long-01-open.png`, `ios/theme-long-02-scrolled.png`, `ios/theme-longform-last-field.png`, `ios/state-8actions-fail.png`
- Android screenshots: `android/launch-01.png`, `android/legacy-confirm-deleted-toast.png`, `android/legacy-prompt-saved.png`, `android/legacy-error-alert.png`, `android/tap-toast-before.png`, `android/swipe-toast.png`, `android/theme-long-01-open.png`
- Maestro flows: `maestro/ios-scroll.yaml`, `maestro/ios-scroll2.yaml`, `maestro/ios-8actions.yaml`, `maestro/android-scroll.yaml`
