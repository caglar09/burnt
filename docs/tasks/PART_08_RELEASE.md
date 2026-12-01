# Part 08 — Performance, QA & release

Status: NOT STARTED. Depends on: 07. Read [master plan](../MASTER_PLAN.md), [architecture](../ARCHITECTURE.md), [API](../API_CONTRACT.md), [theme](../THEME_CONTRACT.md), [lifecycle](../OVERLAY_LIFECYCLE.md), [acceptance](../ACCEPTANCE_CRITERIA.md) and [state](../PROJECT_STATE.md).

## Work
Measure cold/warm p95 and frame timings, allocations, memory stress, queue bursts and startup/package delta versus baseline on reference and low-memory devices. Run full acceptance/compatibility matrix including static frameworks, shrinking, real devices, accessibility, legacy/web regression, missing module. Pin reproducible CI/deps, inspect npm pack contents/install in clean fixtures, verify version/changelog/license, release notes and limitations. Record findings and blockers.

## Change boundaries
benchmarks, tests, CI, docs, package metadata and fixes necessary for gates. No automatic npm publish, app rollout or merge without authorization; no fabricated measurements.

## Verification
All required gates PASS with evidence; document any explicitly approved scope limitation; no critical open issue. Final report includes commit, raw benchmark evidence, device matrix and release candidate installation instructions.

## Exit criteria
G3: evidence-backed release candidate ready for maintainer approval.
- [ ] Required changes complete and reviewed against shared contract.
- [ ] Relevant actual checks and native/runtime evidence recorded; failures/blockers explicit.
- [ ] PROJECT_STATE, acceptance evidence and decision log updated; focused commit created.
- [ ] Dependency gate met before next part; no unsupported claims.

## Handoff
Record commit, changed files, exact commands, platform/version/device, observed results, evidence links, known limitations and next task. Mark unavailable tests NOT RUN/BLOCKED. Follow [agent instructions](../../AGENTS.md).
