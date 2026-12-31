# Project state

Last planning update: 2026-12-01.
Baseline: `2b5b4f9649cc6526ca809c3d2ef9ab45252b7d46` (master after PR #1 merge).
Scope: Burnt library only. Part 01/02/03/04/05/06/07 implementation in progress; no consuming-app changes.

| Part | Status | Evidence |
|---|---|---|
| 01 Foundation | BLOCKED / IN PROGRESS | Compatibility slice, fixture and probe authored; native/JS gate not verified |
| 02 Theme engine | IMPLEMENTED CANDIDATE / PARTIALLY VERIFIED | TypeScript strict smoke, 25 Jest tests, and Kotlin/JVM fixture PASS; frozen install/Swift/native gate pending |
| 03 Coordinator | IMPLEMENTED CANDIDATE / PARTIALLY VERIFIED | Swift/Kotlin pure lane suites PASS; host compilation/UI/runtime gate open |
| 04 Dialog renderer | IMPLEMENTED CANDIDATE / PARTIALLY VERIFIED | Swift/Kotlin admission, Android SDK compile and JS PASS; device gate open |
| 05 Toast renderer | IMPLEMENTED CANDIDATE / PARTIALLY VERIFIED | Swift/Kotlin admission and Android SDK compile PASS; device gate open |
| 06 Lifecycle | IMPLEMENTED CANDIDATE / PARTIALLY VERIFIED | Same-owner resume, callback guards and native/JS tests; G2 open |
| 07 Theme Lab | IMPLEMENTED CANDIDATE / VERIFICATION PENDING | Modern fixture editor, typed builders, resources and guide; native builds open |
| 08 Release | NOT STARTED | No modern release/performance evidence |

Current focus: consolidated review of Parts 01–07 in PR #8 (base master), which replaces stacked PRs #2–#7. G1/G2 remain open; no merge/release implied. Local checks on 0f8aca8 (2026-12-30, Xcode 26.6): frozen yarn install, build, Jest 45/45, lab typecheck, iOS SDK typecheck of v2 hosts and Swift lane/admission/envelope tests PASS. Example app builds and device/runtime checks NOT RUN locally.

Review-fix evidence (2026-12-30, commit 12fc80f): Swift and Kotlin coordinator lane tests, Android host compile against API 35, iOS SDK typecheck, yarn build and Jest 45/45 PASS. iOS 26.5 simulator (iPhone 17e), throwaway Expo 55.0.32 / RN 0.83.10 Release app from the packed tarball: two queued default toasts both shown, 9th/10th queued toast rejected, queued expiry about 15s, dismiss/update/replace, dialog show/dismiss/reject and a tapped dialog action with field value PASS. Android first APK build attempt FAILED (no disk space).

Android follow-up (2026-12-30, Pixel_9_Pro emulator, same Expo 55 throwaway app, Release arm64): the library initially failed `:burnt:compileReleaseKotlin` (Java 17 / Kotlin 11 JVM target mismatch), fixed by pinning 11 only below AGP 8. After the fix: the same auto suite and tapped dialog action PASS; persistent full-width toast follows portrait → landscape → portrait without Activity recreation, stays inside side insets and is centred. Resizing the window in place left the surface offset after rotation, so the banner is rehosted instead. Physical devices NOT RUN; G1/G2 remain open.

## Open issues / decisions
- Select exact supported RN/Expo versions and bridge strategy after compatibility spike.
- Confirm Android toast host strategy via public APIs across modal/IME scenarios.
- Finalize schema, ID/update/queue semantics, length metric and error behavior in Part 02.
- Confirm release build fixtures use local package, toolchain/lockfiles reproducible.
- Hardware/accessibility/performance tests not run.

## Handoff template
Part / status / commit / changes / tests actually run / evidence / blockers / decisions / next step. Record failed commands and incomplete items. Never overwrite prior evidence with a blanket completion statement.

## Part 01 handoff (2026-12-01)
- Baseline inspected at 0c20e6dd59fb6d0fd2c412e1988aecbec31df7bf. Candidate SDK 55.0.32 / RN 0.83.10 / Core 55.0.27; retain Expo adapter pending evidence.
- Lazy native resolution, missing-method guard, fallback method names and AGP namespace/publishing compatibility edits. Legacy rendering preserved by intent, not yet regression-tested.
- Local tarball Expo fixture and isolated Android public Dialog probe added; bare bootstrap and modern CI definitions added subsequently; native wiring, generated lockfile, CI results and hardware checks still pending.
- Local environment: Node 22.16.0/npm 10.9.2; GitHub DNS resolution failed for git ls-remote, npm registry unavailable. Dependency install, TS/Jest, iOS/Android build and runtime NOT RUN. Original gate remains open; maintainer exception authorizes Part 02 development only.

## Part 02 handoff (2026-12-01)
- Base e3ff18630b97ee6eb82db4e205688a5845ef9009; feature branch feat/part-02-theme-engine.
- v2 theme registry, strict token validation, normalized descriptor contracts, capability-safe transport, exact-instance handle/event abstraction, shared fixture JSON, Swift/Kotlin envelope parser and test sources, typed public exports and legacy wrapper routing added. Native v2 capability flags false (apiVersion 1), no renderer/coordinator changes.
- Tests: src/__tests__/theme.v2.test.ts, overlay.v2.test.ts, shared fixture JSON, tests/contracts/main.swift, Android OverlayDescriptorV2Test.kt. Candidate CI .github/workflows/v2-contract.yml; full dependency install/build, Jest and native application/runtime checks require actual evidence. Local git ls-remote failed DNS; no package install claim. 
- Remaining: run Part 01 deferred tests, run Part 02 contract tests and package build, review native descriptor conversion/candidate decisions. Native rendering and resource lookup intentionally deferred. Do not mark either gate PASS without evidence.

### First Part 02 CI evidence
- Tested SHA 78ad703f1888462017abb7829ce7528f8f697abd; [V2 contract run](https://github.com/caglar09/burnt/actions/runs/46658608109).
- Kotlin/JVM shared envelope test PASS ([job](https://github.com/caglar09/burnt/actions/runs/46658608109/job/142681725373)); not an Android app build.
- Full JS job FAIL at frozen dependency install: "Your lockfile needs to be updated"; TypeScript package build and Jest skipped ([job](https://github.com/caglar09/burnt/actions/runs/46658608109/job/142681724830)). Root lockfile remains a Part 01 blocker. No lockfile integrity checks weakened.
- Swift job was queued when inspected. Independent TypeScript smoke job added to separate v2 checks from package install; results pending.

### Subsequent Part 02 CI evidence
- [V2 contract run](https://github.com/caglar09/burnt/actions/runs/46658979023), SHA 0a84b33391e399e2078bc2eab212e6016959fc13: standalone strict TypeScript 5.8.3 compile and Node smoke PASS ([job](https://github.com/caglar09/burnt/actions/runs/46658979023/job/142683022785)); Kotlin/JVM envelope fixture PASS ([job](https://github.com/caglar09/burnt/actions/runs/46658979023/job/142683022935)). Swift queued at inspection. Frozen JS install still failed.
- [Existing JS PR workflow](https://github.com/caglar09/burnt/actions/runs/46658718145/job/142682114463), merge SHA 76aa818 from 78ad703 into Part 01 base: `corepack yarn install --no-frozen-lockfile` (existing workflow), `corepack yarn build` and Jest PASS, 4 suites / 25 tests (theme, overlay, dialog, native module). This is functional evidence only; non-frozen install does not resolve reproducibility. No integrity setting weakened by Part 02.
- G1 remains open and Swift/native device integration not verified. Documentation-only evidence commit does not alter tested source. Part 02 contract review still pending; no merge or Part 03.

## Part 03 handoff (2026-12-01)
- Base c933a937b33dbd206b2f6ffc3f0a3376515357af. Maintainer authorized Part 03 continuation; earlier gates remain open.
- Pure Swift/Kotlin OverlayLaneV2: independent active/pending lanes, 16/8 bounds, replace/reject, duplicate generation guards, exact-instance commands, queued ephemeral TTL, persistent/timeout and duration update, ordered remove/terminal/present effects. Native main-thread host coordinators and internal probe bridge; no renderer capability enabled. Legacy code paths preserved.
- iOS one eligible foreground scene, interactive key window with guarded restoration, non-key hit-test passthrough toast window; observers drain on background/disconnect. Android Activity Dialog for above toast, Activity decor fallback for below when probe dialog active; rehost across Burnt dialog changes. Later RN Modal ordering unproven. Both use placeholder controls and attachment-level shown, not frame timing.
- Tests and manual matrix: docs/PART_03_VERIFICATION.md, tests/coordinator, .github/workflows/coordinator-v2.yml. CI result pending at authoring. Native app builds, actual z-order, touch, keyboard/focus, host lifecycle and legacy coexistence remain unverified. No Part 04/05 until gate reviewed/authorized. Resume and hardened lifecycle deferred.

### Part 03 observed CI evidence
- Tested SHA 1b92d4c8ae49e454f14eabd46ba075c6a090cabd, [coordinator run](https://github.com/caglar09/burnt/actions/runs/46662591063): [Kotlin/JVM lane test](https://github.com/caglar09/burnt/actions/runs/46662591063/job/142695848051) PASS (Kotlin 2.4.21/JDK 17), [Swift lane test](https://github.com/caglar09/burnt/actions/runs/46662591063/job/142695848233) PASS (Swift 6.4.3 Linux). These verify state logic, not native host behavior.
- Existing JS PR workflow [job](https://github.com/caglar09/burnt/actions/runs/46662625157/job/142695966502) reported PASS; non-frozen dependency workflow is not reproducibility proof. UIKit SDK typecheck queued; standalone Android SDK compile job added, result pending. Full Expo bridge/app builds and actual devices still unverified. No gate closure.

## Part 04 handoff (2026-12-01)
- Base 6483533794e0a006f42bb331a53f01e0875428cc. Part 03 standalone host SDK checks PASS ([run](https://github.com/caglar09/burnt/actions/runs/46662926465)), old native smoke iOS/Android PASS ([run](https://github.com/caglar09/burnt/actions/runs/46662942003)); modern foundation run FAILED ([run](https://github.com/caglar09/burnt/actions/runs/46662941996)). No device/runtime proof.
- Custom UIKit/Android Views dialog, styling helpers, resource references, role/appearance, field validation, loading, scroll and input; public v2 dialog bridge and events. Candidate native dialog capability true, resume/toast false. Legacy cross-path mutual exclusion. Native UI checks pending; no production certification.
- New admission tests and SDK compile jobs, fixture and PART_04_VERIFICATION.md. Remaining gaps recorded there. Part 05 authorized separately by maintainer; no gate closure/merge/release.

### Observed Part 04 CI (SHA e38bd2f5398743a81f44ffd578539664bb35011f)
- [Renderer admission](https://github.com/caglar09/burnt/actions/runs/46700673946): Swift and Kotlin PASS. [Coordinator SDK run](https://github.com/caglar09/burnt/actions/runs/46700674205): Android host typecheck PASS, Swift/Kotlin lane PASS, UIKit queued at inspection.
- [Existing JS contract](https://github.com/caglar09/burnt/actions/runs/46700673948) PASS; [V2 contract](https://github.com/caglar09/burnt/actions/runs/46700673904) standalone TS and Kotlin envelope PASS, frozen install FAIL. Foundation modern Android job FAIL. No runtime/device evidence.

## Part 05 handoff (2026-12-01)
- Base e38bd2f5398743a81f44ffd578539664bb35011f, Part 04 PR #5. Native CustomToastV2, ToastValidationV2, full toast patch and public event bridge; shared resource/style helpers. Banner/pill, position, gesture, haptic, persistent timer, exact-instance commands. Rehost preserves shown state/timer; resume false. Legacy toast/alert unchanged.
- SHA b57968d6fa260a4653a4f5049ed868b287432e18: [renderer admission](https://github.com/caglar09/burnt/actions/runs/46701282067) Swift/Kotlin PASS; [coordinator](https://github.com/caglar09/burnt/actions/runs/46701282488) Android SDK host compile PASS, UIKit queued at inspection. Later minor validation parity fix and additional JS wrapper/patch tests require new run.
- Manual matrix and known limitations in PART_05_VERIFICATION.md. Modern Expo/bare compatibility, real modal/keyboard/touch, resource shrink, accessibility, focus and lifecycle still open. No gate closure, no merge/release. Next Part 06 only after review/maintainer authorization.

### Latest renderer CI evidence
- Source/test SHA 09526ac34f92349cdef648ed2929cd5c6d8fb1df: [renderer admission](https://github.com/caglar09/burnt/actions/runs/46701765151) Swift/Kotlin PASS; [coordinator checks](https://github.com/caglar09/burnt/actions/runs/46701765253) Swift/Kotlin lane and Android SDK compile PASS, iOS UIKit job queued at inspection. [JS job](https://github.com/caglar09/burnt/actions/runs/46701811977/job/142837106787), PR merge SHA a659d97: package build and 5 Jest suites/29 tests PASS via existing non-frozen install. New wrapper/patch regressions passed. Part 04 [legacy Android native smoke](https://github.com/caglar09/burnt/actions/runs/46700673773/job/142832986470) PASS; iOS queued. Part 05 native smoke still in progress/queued at inspection. Modern Foundation Android failure log confirms frozen root lockfile mismatch; do not weaken frozen check. All actual device/UI gates remain open. Final evidence-only commit changes no tested source.

## Part 06 handoff (2026-12-01)
- Base f69ce1f9b114e85b87a775ed85b3f54f1fba9953. Part 05 standalone host SDK checks PASS ([run](https://github.com/caglar09/burnt/actions/runs/46701765253)); modern Foundation FAIL ([run](https://github.com/caglar09/burnt/actions/runs/46701812054)), native smoke jobs cancelled ([run](https://github.com/caglar09/burnt/actions/runs/46701811992)). Prior runtime gates open.
- Same-owner process-local suspension/resume, paused monotonic duration, 300s expiry, queued opt-in policy, snapshot input, epoch guards/5s attachment watchdog, runtime/legacy disposal and memory pressure, JS event ordering/dismiss dedupe. Candidate lifecycleResume flag true. Native same-owner only; recreation/disconnect terminal.
- Initial SHA 7cbe822eeafec81265bbbe0911b955023499f4a3 Kotlin lane PASS ([job](https://github.com/caglar09/burnt/actions/runs/46718978487/job/142898835162)), standalone TS PASS ([job](https://github.com/caglar09/burnt/actions/runs/46718978542/job/142898835144)). Android SDK FAIL ([job](https://github.com/caglar09/burnt/actions/runs/46718978487/job/142898835641)): renderer invalidate name conflicts with View; renamed invalidatePresentation, rerun required. See PART_06_VERIFICATION.md for matrix and limits. No G2 closure or device evidence.

### Part 06 observed CI after fix (72553b504ba8900bd746110d51c68d57fe7434b3)
- [Coordinator run](https://github.com/caglar09/burnt/actions/runs/46719334485): Swift/Kotlin lifecycle lane suites and Android SDK host compile PASS after rename. UIKit job queued at inspection. [JS job](https://github.com/caglar09/burnt/actions/runs/46719369170/job/142900246164): package build and 5 suites/32 tests PASS via existing non-frozen workflow. Frozen install remains FAIL; no device evidence.

## Part 07 handoff (2026-12-01)
- Base 72553b504ba8900bd746110d51c68d57fe7434b3, PR #7. Modern Foundation fixture adds ThemeLab.tsx, typed examples, live scope/layout/token controls, native previews, root/modal/nested/bottom-sheet host, capability errors, metadata history, queue/lifecycle/JS load scenarios. Bare bootstrap copies showcase, legacy example unchanged.
- Generic checkmark icon generated, ABeeZee font/license fetched at setup from pinned upstream commit with Git blob hash checks; installer adds to generated fixture native resources only, Android keep XML and iOS resource phase/UIAppFonts. No font binary in library or runtime download.
- Typed example normalization and screen typecheck, resource source CI, updated README/fixture guides and THEME_LAB_GUIDE/PART_07_VERIFICATION. Actual native app build/install and all visual/manual scenarios remain unverified; G1/G2 open. Part 08 not started, no publication or merge.

### Part 06/07 CI follow-up
- Part 06 legacy native smoke iOS and Android PASS at 72553b5 PR ([run](https://github.com/caglar09/burnt/actions/runs/46719369281)). Standalone UIKit SDK typecheck was queued at inspection; no modern release/runtime evidence.
- Part 07 SHA 7406e3e: [resource checks](https://github.com/caglar09/burnt/actions/runs/46720663718) PASS, pinned font/notice and generated artwork source only. [JS job](https://github.com/caglar09/burnt/actions/runs/46720664023/job/142904871974): package build PASS, 6 suites/34 Jest tests PASS; Theme Lab screen typecheck FAIL (legacy toast sample missing required id). Fixed example with explicit legacy id and preset; rerun required, no public type changes.

## Example consolidation (2026-12-01)
- Maintainer base 7a1116894d1f496aba2847cc41987091b6b96c6b; sole maintained app `example/`. Preserve existing package declarations, native project files and all lockfiles. Theme Lab, public overlay/lifecycle/queue examples and prior legacy examples share the app. Remove fixed-version Foundation Expo/bare fixture trees and obsolete dedicated workflow; move source/resource checks to example. See ADR-036 and example/README.md. Native app runtime, modern compatibility and release benchmarks NOT RUN; prior CI remains historical. No Part 08, merge or publish.

## Existing example runtime repair (2026-12-01)
- Maintainer observed nativeAvailable true, null API/schema and all v2 flags false; JS theme resolution succeeds. SDK 47 source confirms proxy sync functions may be unavailable and native addListener is not the modern subscription contract. Add native descriptor constants, legacy event adapter and conservative no-scene iOS window fallback. Preserve current dependencies. Actual local binary and simulator results pending; no guarantee that stale binary is the sole cause.
- Example home status, preview/theme/diagnostics tabs, operation error summaries, newest-first filtered logs, selectable report, collapsed resolved JSON and native method inventory. No arbitrary payload/input logs. Regression tests cover legacy constant/modern direct/legacy emitter and unsupported gating; CI and native runtime verification pending. No Part 08, merge or release.

- Previous consolidation CI 46736486817 exposed legacy example typecheck errors (missing React import, expo-status-bar root typecheck, intersected custom icon type). Fixed React import, use built-in RN StatusBar, omit inherited web icon type for custom native icon. Previous iOS smoke 46736486635 failed CocoaPods on removed Ruby File.exists?; add conditional compatibility alias in example Podfile, no dependency upgrade. Android Kotlin compilation passed on previous commit; new repair requires recheck.

## Dialog overflow and form-scroll hardening (2026-12-01)
- Maintainer reported iOS dialog renders successfully and provided a screenshot of the long-message example with truncated visible content. Scroll behavior itself was not established by the still image. Native inspection identified card/stack fit at compression resistance priority; lower fit priority, protect text and field intrinsic heights, bounded textarea and viewport, focus/keyboard reveal, inline validation, Android bounded measurement and nested gesture handoff. Preserve existing whole-card scroll semantics; no sticky footer or new public theme token. No dependency changes.
- Theme Lab adds long text with END marker, 12-field mixed form, six keyboard types, 40-line prefilled textarea and required-first-field validation; maxHeight and scrollable controls. JS descriptor tests expanded across all layout variants/scopes. Device matrix in PART_04_VERIFICATION.md; actual iOS/Android scroll and keyboard evidence still pending. Previous example CI 46740190089 passed; rerun for this change required. No Part 08, release or merge.

## Fixed header/footer dialog (maintainer-approved follow-up)
- Separate native header, body scroll and actions; body height derives from measured intrinsic regions, maxHeight and keyboard-safe cap. Whole-card fallback when chrome cannot fit or body has less than 44pt/dp (or its smaller intrinsic height). Same input views retained, focus/validation reveal uses active viewport. Pure mirrored viewport policy checks (9 cases + 900-height sweep), SDK host compile workflow updated, Theme Lab adds eight-action constrained fallback. No new dependencies/public API; legacy renderer untouched. New CI/device evidence pending; prior overflow mode superseded by ADR-039. G1/G2 remain open; no Part 08, merge or publish.

## Behavior Lab (maintainer-approved Part 07 UX follow-up)
- Replace shared overlay control panel with 24 guided scenarios, seven categories plus Diagnostics, fixed per-scenario options, root/modal/nested hosts, event/result assertions, explicit manual observation, session timeout/cancellation/reset, metadata-only report. Expected rejection tests check codes without fabricating success. CHECK is not PASS until manual observation. Results are in-memory for a visit; no native/package changes. Source and mocked scenario tests added; CI and actual emulator/device evidence pending. No Part 08, merge or release; G1/G2 open.

## README showcase (maintainer request)
- Documentation-only refresh of the public README: native v2 features, illustrative SVG artwork (not screenshots), typed API examples, theme precedence, coordinator/lifecycle, single Playground setup, legacy demos/attribution and linked verification evidence. No runtime, dependency, package version or release change. At 7457c54 JS build, 45/45 Jest tests and example typecheck PASS (run 46745757055); Android smoke PASS (46745757182); iOS smoke queued at inspection. At fb105ae mirrored renderer policy tests, Swift/Kotlin lane tests and Android SDK host compile PASS; UIKit queued. Device and release gates remain open.

## Expo-free integration (separate branch, maintainer-authorized)
- Branch feat/expo-free-native-module from 0f8aca8. Preserve renderer/lanes/descriptor code and API; replace native module adapters, legacy DTO/Promise types, transport, Gradle/podspec, root build tooling and package peers. Independent RN CLI example-bare installs exact local archive, audits dependency graph, verifies autolinking and reuses test screens. Initial RN 0.83.10 New Architecture interop target, not a Codegen TurboModule; old architecture/Expo-host compatibility unverified. See EXPO_FREE_INTEGRATION.md. Native builds, dependency lock refresh and actual runtime evidence pending. No merge/publish or gate closure.

## Single example app (2026-12-31, feat/single-example)
Merged feat/expo-free-native-module and folded example-bare into example/ (ADR-043). Host: macOS, JDK 17.0.14, Node 20.
- `yarn build`, `yarn test` (48/48), `tsc -p example/tsconfig.lab.json`, example typecheck, `node tests/verify-expo-free.cjs`: PASS.
- Android `./gradlew app:assembleRelease -PreactNativeArchitectures=arm64-v8a` (lintVital skipped), Pixel 9 Pro emulator: PASS; Auto Suite 10/10, one Theme Lab dialog.
- iOS `xcodebuild -configuration Release -sdk iphonesimulator` , iPhone 17 simulator: PASS; Auto Suite 10/10, one legacy success toast.
- NOT RUN: Behavior Lab, remaining Theme Lab and Legacy cases, rotation on this build, physical devices, the updated CI workflow, Theme Lab optional resource installer.
