# Project state

Last planning update: 2026-12-01.
Baseline: `2b5b4f9649cc6526ca809c3d2ef9ab45252b7d46` (master after PR #1 merge).
Scope: Burnt library only. Part 01/02 implementation in progress; no consuming-app changes.

| Part | Status | Evidence |
|---|---|---|
| 01 Foundation | BLOCKED / IN PROGRESS | Compatibility slice, fixture and probe authored; native/JS gate not verified |
| 02 Theme engine | IMPLEMENTED CANDIDATE / PARTIALLY VERIFIED | TypeScript strict smoke, 25 Jest tests, and Kotlin/JVM fixture PASS; frozen install/Swift/native gate pending |
| 03 Coordinator | NOT STARTED | Existing fork coordinator is baseline only |
| 04 Dialog renderer | NOT STARTED | Existing basic dialogs are baseline only |
| 05 Toast renderer | NOT STARTED | Legacy paths only |
| 06 Lifecycle | NOT STARTED | No new state-machine tests |
| 07 Theme Lab | NOT STARTED | Legacy example only |
| 08 Release | NOT STARTED | No modern release/performance evidence |

Current focus: Part 02 on feat/part-02-theme-engine, stacked on feat/part-01-foundation. Maintainer explicitly deferred Part 01 tests and authorized Part 02 work. G1 is not passed; no merge/release or Part 03 authorization implied. Previous PR #1 native smoke result applies only to prior environment.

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
