# Part 02 — Public API & theme engine

Status: IMPLEMENTED CANDIDATE / PARTIALLY VERIFIED. Depends on: 01 / G1 (maintainer exception to start implementation; gate not passed). Read [master plan](../MASTER_PLAN.md), [architecture](../ARCHITECTURE.md), [API](../API_CONTRACT.md), [theme](../THEME_CONTRACT.md), [lifecycle](../OVERLAY_LIFECYCLE.md), [acceptance](../ACCEPTANCE_CRITERIA.md) and [state](../PROJECT_STATE.md).

## Work
Finalize API and theme contracts; decide merge/reset semantics, color/unit formats, ID/instance IDs, error/result/event schemas, loading ownership, queue bounds, duration/Unicode metric. Implement JS registry, immutable snapshots, typed descriptors, validation, capability-safe optional module load and handle/event abstraction; define platform schema fixtures; keep legacy paths. Native data conversion boundary independent of renderer.

## Change boundaries
src types/API/theme/transport, native descriptor definitions only, tests, docs. No broad window or renderer feature implementation; no app data; no remote image API.

## Verification
Unit tests for defaults, merge, invalid values, snapshot, optional module, old module, wrappers and shared payload fixtures. Typecheck and package build; contract review before 03.

## Exit criteria
Typed stable schema, validated theme resolution, safe capabilities and legacy behavior.
- [ ] Required changes complete and reviewed against shared contract.
- [ ] Relevant actual checks and native/runtime evidence recorded; failures/blockers explicit.
- [ ] PROJECT_STATE, acceptance evidence and decision log updated; focused commit created.
- [ ] Dependency gate met before next part; no unsupported claims.

## Handoff
Record commit, changed files, exact commands, platform/version/device, observed results, evidence links, known limitations and next task. Mark unavailable tests NOT RUN/BLOCKED. Follow [agent instructions](../../AGENTS.md).

## Implementation handoff
- Implemented candidate TypeScript API, registry/configure/registerTheme/resolveTheme, immutable snapshot, strict theme/descriptor validation, version and method gated capabilities, v2 handles/events and native envelope definitions. New renderer calls intentionally unsupported by current native binaries.
- Added shared fixtures and JS/Swift/Kotlin tests; exact commands in [contract verification](../PART_02_VERIFICATION.md). No native window/renderer or app-specific code.
- Review ADR-017–021 and actual checks before starting Part 03. Part 01 tests remain deferred, not waived. Do not mark verification complete until results recorded.

Observed verification: standalone strict TypeScript/Node smoke PASS; Kotlin/JVM fixture PASS; package build and 25 Jest tests PASS under pre-existing non-frozen CI. Frozen install FAIL; Swift pending. See acceptance evidence for exact SHAs and run links. No native application build/runtime assertion.
