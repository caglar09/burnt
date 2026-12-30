# Part 01 — Foundation & compatibility

Status: BLOCKED / IN PROGRESS (2026-12-01). Depends on: None. Read [master plan](../MASTER_PLAN.md), [architecture](../ARCHITECTURE.md), [API](../API_CONTRACT.md), [theme](../THEME_CONTRACT.md), [lifecycle](../OVERLAY_LIFECYCLE.md), [acceptance](../ACCEPTANCE_CRITERIA.md) and [state](../PROJECT_STATE.md).

## Work
Inspect package.json, podspec, Android Gradle, module config, platform adapters, example and CI. Capture legacy export and render baseline. Select exact compatible RN 0.83.x / Expo Core stack, pin toolchains and lockfiles. Build generic fixture consuming local fork (JS/native), debug/release iOS static frameworks and Android New Architecture. Validate current dialogs and thin Android non-focusable banner host PoC over RN Modal, nested Modal, new modal, keyboard and touch passthrough. Test missing module import safety path; compare Expo adapter vs bridge-neutral alternative if blocked. Record baseline traces and known supported OS/device matrix.

## Change boundaries
package.json, lockfiles, build config, example/fixtures, CI, docs; isolated PoC only. No full renderer or app-specific work. No silent SDK or architecture change.

## Verification
Install/local package resolution; TS/legacy tests; release builds; real or emulator window behavior and physical device follow-up; evidence matrix. If public toast host fails, document alternatives and stop before broad renderer work.

## Exit criteria
G1: modern generic bare/Expo release builds and Android toast feasibility verified.
- [ ] Required changes complete and reviewed against shared contract.
- [ ] Relevant actual checks and native/runtime evidence recorded; failures/blockers explicit.
- [ ] PROJECT_STATE, acceptance evidence and decision log updated; focused commit created.
- [ ] Dependency gate met before next part; no unsupported claims.

## Handoff
Record commit, changed files, exact commands, platform/version/device, observed results, evidence links, known limitations and next task. Mark unavailable tests NOT RUN/BLOCKED. Follow [agent instructions](../../AGENTS.md).

## Implementation slice
Lazy adapter lookup and missing-method error handling, AGP compatibility edits, local tarball Expo fixture and isolated Android banner probe. See project state and acceptance evidence. Historical commands retired; see ../../example/README.md. Remaining: generate/check in lockfile, complete native integration of independent bare CLI bootstrap, CI/native debug and release builds, runtime/legacy/web checks, record actual OS/device/toolchain and decide Android host. G1 not satisfied.

Maintainer update: separate fixed-version fixtures removed, all maintained sample screens in `example/`. Prior modern/bare compatibility work remains unverified; see ADR-036 and [current example guide](../../example/README.md).
