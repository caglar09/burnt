# Part 05 — Custom toast renderer

Status: IMPLEMENTED CANDIDATE / PARTIALLY VERIFIED. Depends on: 03 (maintainer authorized sequential continuation after 04). Read [master plan](../MASTER_PLAN.md), [architecture](../ARCHITECTURE.md), [API](../API_CONTRACT.md), [theme](../THEME_CONTRACT.md), [lifecycle](../OVERLAY_LIFECYCLE.md), [acceptance](../ACCEPTANCE_CRITERIA.md) and [state](../PROJECT_STATE.md).

## Work
Implement native banner/pill, top/bottom offsets, typography, asset/icon, surface styles, long message wrapping, native animation, tap/swipe and supported haptics. Reuse non-focusable hosts; handles/id update/dismiss, persistent duration 0, bounded/coalescing lane, monotonic timers and ordered events. Preserve legacy SPIndicator/ToastAndroid behavior; document native layout limits.

## Change boundaries
toast renderer, toast API glue and tests, separate resource helpers; coordinator changes via owner. No toast action buttons or arbitrary JSX; no OS-wide overlay; no misleading legacy event guarantee.

## Verification
Same id replace/update, stale timer, dismiss before shown, duration 0, burst overflow, tap/swipe, both layer policies, nested modal and later modal, prompt + keyboard and touch passthrough. Native builds, event order tests and device evidence.

## Exit criteria
Native banner/pill over app modals with correct handles/events.
- [ ] Required changes complete and reviewed against shared contract.
- [ ] Relevant actual checks and native/runtime evidence recorded; failures/blockers explicit.
- [ ] PROJECT_STATE, acceptance evidence and decision log updated; focused commit created.
- [ ] Dependency gate met before next part; no unsupported claims.

## Handoff
Record commit, changed files, exact commands, platform/version/device, observed results, evidence links, known limitations and next task. Mark unavailable tests NOT RUN/BLOCKED. Follow [agent instructions](../../AGENTS.md).

Candidate source: CustomToastV2 and ToastValidationV2, coordinator and public native bridge, integration fixture, admission and JS tests. See PART_05_VERIFICATION.md. Independent Android host compile and Swift/Kotlin admission passed on b57968d; device/modern app build and iOS SDK verification pending. No release gate closure.

Latest source/test SHA 09526ac: native admission, lane tests, Android SDK compile and non-frozen package build/29 Jest tests passed. iOS renderer SDK/native smoke and device gates still open; see acceptance evidence. No source changed in evidence commit.
