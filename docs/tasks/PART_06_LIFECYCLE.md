# Part 06 — Lifecycle & interaction hardening

Status: IMPLEMENTED CANDIDATE / PARTIALLY VERIFIED. Depends on: 04 and 05 (maintainer continuation authorized; G2 remains open). Read [master plan](../MASTER_PLAN.md), [architecture](../ARCHITECTURE.md), [API](../API_CONTRACT.md), [theme](../THEME_CONTRACT.md), [lifecycle](../OVERLAY_LIFECYCLE.md), [acceptance](../ACCEPTANCE_CRITERIA.md) and [state](../PROJECT_STATE.md).

## Work
Finish state machine, per-context lifecycle and suspend/resume process-local state, owner invalidation, activity recreation/scene disconnect and memory warning. Guard stale animations/timers, settle after dismiss, idempotent handles/dismissAll, event sequences, JS runtime reload cleanup and permission/IME interruptions. Add deterministic state tests and integration stress scenarios. Re-run legacy regressions.

## Change boundaries
coordinator, both renderers' lifecycle hooks, event/transport cleanup, native/JS integration tests. No process-death promise restoration, no business decision replay, no persistent sensitive input.

## Verification
All lifecycle race scenarios in lifecycle spec; verify one terminal result, no host retention, no duplicate events, focus restore and interaction during JS load; real-device modal and keyboard checks. G2 blocker if any required case fails.

## Exit criteria
G2: deterministic results, coexistence and cleanup with runtime evidence.
- [ ] Required changes complete and reviewed against shared contract.
- [ ] Relevant actual checks and native/runtime evidence recorded; failures/blockers explicit.
- [ ] PROJECT_STATE, acceptance evidence and decision log updated; focused commit created.
- [ ] Dependency gate met before next part; no unsupported claims.

## Handoff
Record commit, changed files, exact commands, platform/version/device, observed results, evidence links, known limitations and next task. Mark unavailable tests NOT RUN/BLOCKED. Follow [agent instructions](../../AGENTS.md).

Handoff: same-owner process-local resume, generation guards, watchdog, native/JS cleanup and tests added. See PART_06_VERIFICATION.md and observed acceptance evidence. First Android SDK compile name clash fixed; rerun required. Device/runtime tests not run. Part 07 explicitly authorized by maintainer, not a passed G2.

After rename fix: Swift/Kotlin lane and Android SDK host checks PASS at 72553b5; existing JS workflow 32/32 PASS. UIKit/device gates open. See acceptance evidence.
