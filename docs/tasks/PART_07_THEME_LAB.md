# Part 07 — Theme Lab & developer experience

Status: IMPLEMENTED CANDIDATE / VERIFICATION PENDING. Depends on: 06 / G2 (maintainer authorized continuation; G2 remains open). Read [master plan](../MASTER_PLAN.md), [architecture](../ARCHITECTURE.md), [API](../API_CONTRACT.md), [theme](../THEME_CONTRACT.md), [lifecycle](../OVERLAY_LIFECYCLE.md), [acceptance](../ACCEPTANCE_CRITERIA.md) and [state](../PROJECT_STATE.md).

## Work
Modern example includes live theme registry/overrides and all dialog/toast layouts, generic bundled sample font/assets, modal/nested modal/bottom sheet, prompt+toast+keyboard, 4 actions, title-less, validation, update/dismiss/persistent, queue, accessibility, lifecycle controls and capability failure demo. Document bare RN/Expo install and rebuild, supported matrix, legacy/new API, localization, asset keep rules and limitations.

## Change boundaries
example, generic fixtures/assets, README and docs, example tests. No consumer app code or customer theme; no new API scope without ADR.

## Verification
Build/install example from local package, test each showcase and accessibility labels, code samples typecheck, all contract features discoverable; no unsupported parity claims.

## Exit criteria
Runnable independent showcase and integration docs.
- [ ] Required changes complete and reviewed against shared contract.
- [ ] Relevant actual checks and native/runtime evidence recorded; failures/blockers explicit.
- [ ] PROJECT_STATE, acceptance evidence and decision log updated; focused commit created.
- [ ] Dependency gate met before next part; no unsupported claims.

## Handoff
Record commit, changed files, exact commands, platform/version/device, observed results, evidence links, known limitations and next task. Mark unavailable tests NOT RUN/BLOCKED. Follow [agent instructions](../../AGENTS.md).

Handoff: ThemeLab.tsx and typed example builders in example/, native host/lifecycle previews, resource installer and docs/THEME_LAB_GUIDE.md, PART_07_VERIFICATION.md. Source tests and actual results recorded in acceptance. App builds/install and visual/manual cases remain open. No Part 08, merge or release.

Maintainer update: separate fixed-version fixtures removed, all maintained sample screens in `example/`. Prior modern/bare compatibility work remains unverified; see ADR-036 and [current example guide](../../example/README.md).
