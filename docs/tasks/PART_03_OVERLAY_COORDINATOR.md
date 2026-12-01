# Part 03 — Native overlay coordinator v2

Status: IMPLEMENTED CANDIDATE / PARTIALLY VERIFIED. Depends on: 02 (maintainer authorized continuation; earlier gates open). Read [master plan](../MASTER_PLAN.md), [architecture](../ARCHITECTURE.md), [API](../API_CONTRACT.md), [theme](../THEME_CONTRACT.md), [lifecycle](../OVERLAY_LIFECYCLE.md), [acceptance](../ACCEPTANCE_CRITERIA.md) and [state](../PROJECT_STATE.md).

## Work
Implement scene/activity-scoped coordinator with separate dialog/toast lanes, ownership and thin bridge adapters. iOS non-key passthrough toast host, interactive dialog host and safe key restoration. Android selected public app-window strategy, correct token, insets, no dim/focus for banner. Main-thread transitions, bounded queues, IDs, terminal settlement, minimal native placeholder views. Test z-order before decorative renderers. Lay state-machine foundation for 06.

## Change boundaries
ios/Overlay, android/.../overlay, native module glue, shared tests. No app-wide overlay permission, private window reflection, custom renderer polish or contract drift.

## Verification
Modal/nested modal, new modal while toast visible, both layer policies, keyboard, outside touches, focus restore, invalid host; compile both platforms. Stop if core host contract cannot be met.

## Exit criteria
Cross-platform window/focus/touch/ordering vertical slice.
- [ ] Required changes complete and reviewed against shared contract.
- [ ] Relevant actual checks and native/runtime evidence recorded; failures/blockers explicit.
- [ ] PROJECT_STATE, acceptance evidence and decision log updated; focused commit created.
- [ ] Dependency gate met before next part; no unsupported claims.

## Handoff
Record commit, changed files, exact commands, platform/version/device, observed results, evidence links, known limitations and next task. Mark unavailable tests NOT RUN/BLOCKED. Follow [agent instructions](../../AGENTS.md).

## Implementation handoff
Pure lane cores, native window hosts, module-owned internal probe bridge and generic test fixture implemented. See [verification](../PART_03_VERIFICATION.md) for commands, manual matrix and known limitations. Public custom renderer flags remain false. No real UI/runtime gate passed; Part 04/05 need host evidence or explicit maintainer exception. Decisions ADR-022–026.

Observed: Swift and Kotlin pure lane suites PASS; existing JS contract job PASS. SDK host checks pending; native app/bridge builds and all visual/runtime cases still open. See acceptance evidence.
