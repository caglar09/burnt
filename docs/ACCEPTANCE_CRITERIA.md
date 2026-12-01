# Acceptance criteria / release gates

All unchecked; implementation not started. Each check requires linked evidence with commit, environment and actual result. Use PASS/FAIL/BLOCKED/NOT RUN, never infer runtime from compile.

## Foundation / contract
- [ ] Generic modern Expo and bare RN fixtures install this fork, debug and release compile on iOS/Android; static frameworks and New Architecture verified.
- [ ] Android public app-scoped toast host feasibility over existing RN Modal and nested windows; later modal, touch passthrough and IME tested.
- [ ] Existing public API/defaults and legacy web behavior preserved; missing/old native module import safe, capability version checks tested.
- [ ] Shared schema fixtures, theme merge, validation, registry snapshots and resource fallbacks pass on both platforms.
- [ ] No consuming-app imports, business rules, assets or deployment code.

## Dialog
- [ ] Standard, watermark (size/opacity/tint/placement), leading layouts; optional title, separator, surface, backdrop, width constraints.
- [ ] Custom bundled font/asset, named appearances and role separation; one/two/four actions; long labels wrap and layout adapts.
- [ ] Text and textarea, placeholder, optional empty values, required/localized validation, maxLength/IME/Unicode, keyboard type, capitalization.
- [ ] Loading/disabled state and duplicate tap protection; result values correct; specific dismiss, dismissAll, queue policies.
- [ ] Long content scroll, reachable actions with keyboard, landscape/tablet, accessibility scaling and focus restoration.
- [ ] Dialog and actions/fields have testID separate from screen-reader labels; accessibility modal semantics and keyboard/back controls.

## Toast and coexistence
- [ ] Native custom banner and pill, top/bottom, safe area, colors, width, text wrap, icons, custom typography, radius, padding, tap/swipe and haptic where supported.
- [ ] Existing RN Modal/bottom sheet + nested modal; toast after dialog and dialog after toast; new modal while toast visible, both layer policies.
- [ ] Toast never steals text input focus or blocks touches outside banner; no system overlay permission.
- [ ] Handle id/instance id, update, explicit dismiss, duration 0, timeout, ordered shown/hidden events, stale event isolation, no unbounded burst queue.
- [ ] Background/foreground and scene/activity lifecycle; configured resume restores process-local input without retaining native host or replaying actions.
- [ ] Legacy alert/toast regression across platforms; limitations of legacy events explicitly documented.

## QA and release
- [ ] Stress scenarios in lifecycle spec and performance budgets measured on release devices; no leak/ANR/crash; raw evidence.
- [ ] VoiceOver/TalkBack, large fonts, reduced motion, RTL-safe layout, localization and release asset shrinking verified.
- [ ] Theme Lab covers every public feature and failure case; integration guide for bare RN and Expo, known limitations and code samples.
- [ ] Reproducible CI, package tarball inspection/install, license/attribution retained, version/changelog and release candidate tested.
- [ ] No stale timers/observers/runtime promises; diagnostics omit sensitive content.
- [ ] Maintainer approval before publication or merge; no registry publish or production rollout implied by completing docs.

## Evidence format
Case ID | part | commit | host and OS | debug/release | command or steps | expected | observed | status | evidence link. Manual tests record device and result, not a generic checkmark. All P0 cases must pass; explicit approved scope decisions for optional features; no waived undisclosed regressions.

## Part 01 evidence (candidate branch, 2026-12-01)
| Case | Status | Evidence |
|---|---|---|
| P01 source audit | PASS | Actual baseline 0c20e6dd59fb6d0fd2c412e1988aecbec31df7bf reviewed: adapters, Gradle, podspec, module config, example and CI. |
| P01 lazy native compatibility | NOT RUN | Tests authored in src/__tests__/nativeModule.test.ts; install unavailable. |
| P01 Expo debug/release | NOT RUN | Fixture and preparation script authored; lockfile, install, autolinking and native build pending. |
| P01 bare debug/release | BLOCKED | Independent CLI bootstrap/instructions added; native integration and builds pending; cannot substitute Expo prebuild. |
| P01 Android modal/IME | NOT RUN | Fixture-only window probe; physical/emulator visual checks pending. |
| P01 legacy/web | NOT RUN | No rendering intentionally changed; test results required. |

G1 remains BLOCKED. No acceptance checkbox is marked complete based on source inspection alone.

## Part 02 evidence
| Case | Status | Evidence |
|---|---|---|
| P02 maintainer dependency exception | RECORDED | Part 01 tests deferred by maintainer; no G1 PASS or waiver. |
| P02 theme registry/descriptor/handles | CANDIDATE IMPLEMENTED | src/v2 and typed exports; tests authored. |
| P02 native capability | CANDIDATE IMPLEMENTED | Both modules report API 1/schema 2/custom flags false; no native build claim. |
| P02 JS/unit/type/package | NOT RUN | Candidate workflow and commands in PART_02_VERIFICATION.md. |
| P02 shared Swift/Kotlin envelope | NOT RUN | Native parser fixtures and test commands supplied. |
| P02 renderer/native resource resolution | DEFERRED | Parts 03–05; descriptors only. |
| P02 legacy/web regression | NOT RUN | Legacy contract tests retained, run actual checks. |

Part 02 contract review and actual results pending. No acceptance checkbox marked complete solely from authored source.

### Actual CI evidence (78ad703f1888462017abb7829ce7528f8f697abd)
| Case | Status | Evidence |
|---|---|---|
| P02 Kotlin/JVM envelope fixture | PASS | [Job](https://github.com/caglar09/burnt/actions/runs/46658608109/job/142681725373), pinned JUnit/org.json; JVM-only. |
| P02 frozen dependency install | FAIL | [Job](https://github.com/caglar09/burnt/actions/runs/46658608109/job/142681724830): lockfile update required. |
| P02 package build/Jest | NOT RUN (skipped) | Frozen dependency install failed. |
| P02 Swift envelope | QUEUED | No result at inspection. |
| P02 independent TS smoke | PENDING | Added to v2-contract workflow; not equivalent to full package build. |

### Subsequent observed CI
| Case | Status | Evidence |
|---|---|---|
| P02 independent strict TS compile + Node smoke | PASS | [job](https://github.com/caglar09/burnt/actions/runs/46658979023/job/142683022785), SHA 0a84b33; exact commands in verification doc. |
| P02 Kotlin/JVM shared fixture | PASS | [job](https://github.com/caglar09/burnt/actions/runs/46658979023/job/142683022935), SHA 0a84b33. |
| P02 package build + Jest (non-frozen existing workflow) | PASS | [job](https://github.com/caglar09/burnt/actions/runs/46658718145/job/142682114463), PR merge SHA 76aa818, 4 suites / 25 tests. Not reproducible-install evidence. |
| P02 frozen install | FAIL | [job](https://github.com/caglar09/burnt/actions/runs/46658979023/job/142683022292); lockfile still needs Part 01 correction. |
| P02 Swift fixture | QUEUED | [job](https://github.com/caglar09/burnt/actions/runs/46658979023/job/142683022667); no PASS claimed. |

No native app, UI, resource resolution, or web runtime PASS inferred from these checks. G1 is open; contract review pending.

## Part 03 evidence
| Case | Status | Evidence |
|---|---|---|
| P03 maintainer continuation | RECORDED | Prior gates deferred; not passed. |
| P03 pure native lanes | CANDIDATE IMPLEMENTED | Swift/Kotlin core, mirrored test suites; CI pending. |
| P03 host/bridge | CANDIDATE IMPLEMENTED | iOS scene windows, Android Activity Dialog/decor, internal probe only. |
| P03 iOS/Android app compile | NOT RUN | Prior frozen dependency lockfile and fixture validation remain blockers. |
| P03 modal/IME/touch/ordering/focus restore | NOT RUN | Manual fixture scenarios in PART_03_VERIFICATION.md; Android later modal and below fallback limitations. |
| P03 lifecycle/device/legacy regression | NOT RUN | No native runtime evidence. |

No renderer capability flag or acceptance gate marked PASS from source alone.

### Observed Part 03 checks (1b92d4c8ae49e454f14eabd46ba075c6a090cabd)
| Case | Status | Evidence |
|---|---|---|
| P03 Kotlin lane | PASS | [job](https://github.com/caglar09/burnt/actions/runs/46662591063/job/142695848051), JVM-only |
| P03 Swift lane | PASS | [job](https://github.com/caglar09/burnt/actions/runs/46662591063/job/142695848233), Linux Foundation only |
| P03 existing JS contract job | PASS | [job](https://github.com/caglar09/burnt/actions/runs/46662625157/job/142695966502), pre-existing non-frozen workflow |
| P03 UIKit SDK typecheck | QUEUED | [job](https://github.com/caglar09/burnt/actions/runs/46662591063/job/142695847710) |
| P03 Android SDK host compile | PENDING | Added independent compile job; no runtime proof |
| P03 native integration and device UI | NOT RUN | G1 and host runtime gate remain open |

## Part 04 evidence
| Case | Status | Evidence |
|---|---|---|
| P04 earlier Part03 SDK host compile | PASS | [run](https://github.com/caglar09/burnt/actions/runs/46662926465), prior SHA only |
| P04 renderer source | CANDIDATE IMPLEMENTED | Swift/Kotlin CustomDialogV2, OverlayStyleV2, public native API |
| P04 admission/SDK/app build | PENDING | Renderer and coordinator CI, actual results required |
| P04 device dialog token/input/RTL/accessibility | NOT RUN | PART_04_VERIFICATION.md |

### Observed renderer CI
| Case | Status | Evidence |
|---|---|---|
| P04 Swift/Kotlin dialog admission | PASS | [run](https://github.com/caglar09/burnt/actions/runs/46700673946), SHA e38bd2f |
| P04 Android SDK host and lane | PASS | [run](https://github.com/caglar09/burnt/actions/runs/46700674205), excludes Expo bridge |
| P04 JS build/test (non-frozen) | PASS | [run](https://github.com/caglar09/burnt/actions/runs/46700673948) |
| P04 iOS SDK | QUEUED | [job](https://github.com/caglar09/burnt/actions/runs/46700674205/job/142832988170) at inspection |
| P05 Swift/Kotlin toast admission | PASS | [run](https://github.com/caglar09/burnt/actions/runs/46701282067), SHA b57968d |
| P05 Android SDK host | PASS | [job](https://github.com/caglar09/burnt/actions/runs/46701282488/job/142835184323), SHA b57968d; no app runtime |
| P05 iOS SDK | QUEUED | [job](https://github.com/caglar09/burnt/actions/runs/46701282488/job/142835183560) at inspection |
| P05 additional JS wrapper/patch tests | PENDING | new tests require actual run |
| P04/05 modern app builds/device visuals | BLOCKED / NOT RUN | Earlier modern Android/lockfile failures; manual matrix outstanding |

No gate passes inferred from standalone tests. Candidate renderer capabilities describe implemented methods, not validated device support.

### Latest observed checks (source SHA 09526ac)
| Case | Status | Evidence |
|---|---|---|
| P04 legacy Android native smoke | PASS | [job](https://github.com/caglar09/burnt/actions/runs/46700673773/job/142832986470), e38bd2f PR; not modern/device evidence |
| P05 Swift/Kotlin renderer admission | PASS | [run](https://github.com/caglar09/burnt/actions/runs/46701765151) |
| P05 Swift/Kotlin lanes and Android SDK compile | PASS | [run](https://github.com/caglar09/burnt/actions/runs/46701765253) |
| P05 JS package build + 29 tests/5 suites | PASS | [job](https://github.com/caglar09/burnt/actions/runs/46701811977/job/142837106787), existing non-frozen workflow, PR merge SHA a659d97 |
| P04/P05 iOS renderer SDK and native smoke | QUEUED | no PASS at inspection |
| P05 native Android smoke | IN PROGRESS | [run](https://github.com/caglar09/burnt/actions/runs/46701811992) |
| Modern Foundation | BLOCKED | [job](https://github.com/caglar09/burnt/actions/runs/46700673955/job/142832987144): frozen lockfile update required |

## Part 06 evidence
| Case | Status | Evidence |
|---|---|---|
| P06 native/JS lifecycle source | CANDIDATE IMPLEMENTED | Same-owner resume, cleanup and deterministic race tests |
| P06 Kotlin lane | PASS | [job](https://github.com/caglar09/burnt/actions/runs/46718978487/job/142898835162), SHA 7cbe822 |
| P06 standalone TypeScript | PASS | [job](https://github.com/caglar09/burnt/actions/runs/46718978542/job/142898835144), SHA 7cbe822 |
| P06 initial Android SDK compile | FAIL / FIXED SOURCE | [job](https://github.com/caglar09/burnt/actions/runs/46718978487/job/142898835641), name clash with View.invalidate; rerun required |
| P06 same-owner resume, IME, memory, runtime UI | NOT RUN | PART_06_VERIFICATION.md |
| G2 | OPEN | Modern build and required device evidence missing |

### Part 06 after fix
| Case | Status | Evidence |
|---|---|---|
| P06 Swift/Kotlin lifecycle + Android SDK compile | PASS | [run](https://github.com/caglar09/burnt/actions/runs/46719334485), SHA 72553b5 |
| P06 JS package build + 32 tests | PASS | [job](https://github.com/caglar09/burnt/actions/runs/46719369170/job/142900246164), non-frozen existing workflow |
| P06 UIKit SDK/native smoke | QUEUED / IN PROGRESS | no final evidence yet |
| G2 runtime/device | OPEN | no device matrix |

## Part 07 evidence
| Case | Status | Evidence |
|---|---|---|
| P07 Theme Lab editor and showcase source | CANDIDATE IMPLEMENTED | Foundation fixture and typed builders |
| P07 source/typecheck and sample normalization | PENDING | JS workflow; record actual result |
| P07 pinned resource source check | PENDING | Theme Lab resource workflow |
| P07 native bundled asset/font, app install, showcase/device accessibility | NOT RUN | PART_07_VERIFICATION.md |
| G1/G2 | OPEN | modern frozen lockfile and native/device verification outstanding |

### Observed follow-up
| Case | Status | Evidence |
|---|---|---|
| P06 legacy iOS/Android native smoke | PASS | [run](https://github.com/caglar09/burnt/actions/runs/46719369281), source SHA 72553b5; not modern/runtime evidence |
| P07 resource-source | PASS | [run](https://github.com/caglar09/burnt/actions/runs/46720663718), source SHA 7406e3e |
| P07 JS build and Jest | PASS | [job](https://github.com/caglar09/burnt/actions/runs/46720664023/job/142904871974), 34/34 tests, existing non-frozen workflow |
| P07 initial screen typecheck | FAIL / FIXED SOURCE | same JS job: legacy sample omitted id; added explicit id and preset, rerun required |

## Example consolidation (ADR-036)
| Case | Status |
|---|---|
| Single example source, legacy + theme + overlay examples | IMPLEMENTED CANDIDATE |
| Example typecheck, native compile, runtime and resource linking | PENDING / NOT RUN |
| Separate fixed-version Foundation Expo and bare fixtures | RETIRED by maintainer; no compatibility PASS |
| Modern Expo/bare, G1/G2/G3 | OPEN |
