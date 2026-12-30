# Part 07 — Theme Lab verification

Candidate implementation; not G2 or example-runtime PASS. Modern example is the existing local-tarball Foundation fixture plus ThemeLab.tsx and typed example builders; legacy example stays unchanged.

## Automated checks
- Existing non-frozen JS contract workflow builds package and runs tests. New themeLabExamples.test.ts normalizes six dialog scenarios across three scopes/three variants and both toast layouts; checks persistent, resume, custom resources, immutable snapshot on replacement. Additional `tsc -p fixtures/foundation-expo/tsconfig.lab.json` checks screen and builders against built package declarations and installed legacy RN types. It is not a modern Expo typecheck or device test.
- theme-lab workflow checks Python/Ruby syntax, pinned resource retrieval/digests, generated PNG/vector and keep XML. Fetch-only does not prove Xcode resource phase or Android shrink behavior. Actual app linking requires generated native fixture.
- Modern foundation workflow installs resources after prebuild and retains frozen root dependency gate. App build/install is blocked by earlier dependency lockfile issues until fixed.

## Manual matrix — NOT RUN
| Scenario | Expected |
|---|---|
| Open Theme Lab from example | local package capabilities, editor and preview controls accessible |
| global/named/call + reset | actual resolved theme reflects selection; accepted snapshot unchanged |
| 3 dialog variants, 2 toast layouts | visible native renderer with expected token changes |
| title-less, 4 actions, long/localized/RTL, prompt | native semantics, scrolling, validation and accessibility |
| sample/missing asset and font | actual bundled icon/font, safe fallback; verify release shrink |
| root / RN Modal / nested / bottom-sheet host | real overlay ordering, touch and focus; later RN Modal while toast active |
| prompt + toast/keyboard | both toast layer policies, original input focus |
| persistent/update/replace/dismiss/queue | same instance patch, correct terminal events, no duplicates |
| default vs resume, 20 replacements, blocked JS | Part 06 matrix; event history metadata only |
| older native/web/unknown theme | honest typed unsupported or unknown-theme failure |
| screen reader / large fonts / RTL | control labels, selected states, native renderer accessibility |
| local tarball modern Expo and bare RN builds | debug/release on both platforms with verified versions and resources |

Record device, OS/API, architecture, app build SHA, actual observation and screenshots without synthetic input values. Theme Lab bottom-sheet host uses transparent RN Modal; not proof of third-party sheet library behavior. Source resource installer restricted to generated fixtures. No consumer-app changes. G1/G2 open; Part 08 requires separate authorization/review.


> Maintainer scope update (2026-12-01): `example/` is now the only maintained example. The separate fixed-version Foundation Expo/bare fixtures and their dedicated CI were removed. Earlier fixture references/results are historical, not current commands or successful compatibility evidence. Use [example guide](../example/README.md) for current setup. Modern Expo/bare verification remains NOT RUN; G1/G2 stay open.

## Behavior Lab follow-up
Open Behavior Lab → choose category → open scenario → Run test. Verify that modal cases run inside the selected host, FIFO follows A/B/C, reject/overflow expected codes are treated as checks, lifecycle requires actual background/resume, and manual observations do not pass automatically. Reset must cancel the running scenario, drain overlays, suppress stale callbacks and allow the next run. Verify report contains only metadata, test statuses and checks. Source tests use mock handles to check evaluator/runner logic, not device behavior. All runtime scenarios remain NOT RUN until observed on device.
