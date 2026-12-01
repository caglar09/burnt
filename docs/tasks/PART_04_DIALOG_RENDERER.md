# Part 04 — Custom dialog renderer

Status: IMPLEMENTED CANDIDATE / PARTIALLY VERIFIED. Depends on: 03 (maintainer authorized continuation). Read [master plan](../MASTER_PLAN.md), [architecture](../ARCHITECTURE.md), [API](../API_CONTRACT.md), [theme](../THEME_CONTRACT.md), [lifecycle](../OVERLAY_LIFECYCLE.md), [acceptance](../ACCEPTANCE_CRITERIA.md) and [state](../PROJECT_STATE.md).

## Work
Implement standard/watermark/leading, optional title, scroll content and reachable footer, separators, custom resources/fonts, role vs appearance and button wrap; text/textarea, localization, validation, loading/disabled, keyboard/IME, test identifiers/accessibility. Use shared schema and coordinator. Native dismissal completes before result. Preserve existing dialog defaults and wrappers.

## Change boundaries
dialog renderer and resource helpers, dialog tests and examples; coordinate shared assets/schema ownership. No toast renderer changes, arbitrary JSX or business callbacks. Advanced field widgets outside scope.

## Verification
Golden payload/layout tests; one/two/four actions; no title, long text, multiline/empty prompt, maxLength and IME composition, required validation, loading/double tap, specific dismiss; large fonts, RTL, keyboard, landscape, accessibility. Native builds and visual evidence.

## Exit criteria
All generic dialog token groups supported on both platforms.
- [ ] Required changes complete and reviewed against shared contract.
- [ ] Relevant actual checks and native/runtime evidence recorded; failures/blockers explicit.
- [ ] PROJECT_STATE, acceptance evidence and decision log updated; focused commit created.
- [ ] Dependency gate met before next part; no unsupported claims.

## Handoff
Record commit, changed files, exact commands, platform/version/device, observed results, evidence links, known limitations and next task. Mark unavailable tests NOT RUN/BLOCKED. Follow [agent instructions](../../AGENTS.md).

Candidate source: CustomDialogV2 and OverlayStyleV2 on both platforms, DialogValidationV2, coordinator and public native bridge, generic fixture, tests/renderers. See PART_04_VERIFICATION.md for checks and limitations; not a completed device gate.

Observed Part04 SHA e38bd2f: Swift/Kotlin admission, Android SDK host compile, standalone TS and existing non-frozen JS contract job PASS; iOS SDK job queued at inspection. Native app runtime/modern Foundation/device checks open. See acceptance evidence.
