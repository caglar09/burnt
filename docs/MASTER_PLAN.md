# Burnt Native Overlay SDK — Master Plan

Status: **approved scope / Parts 01–07 candidate implementation; verification pending**. Baseline: `2b5b4f9649cc6526ca809c3d2ef9ab45252b7d46` (merged interactive-dialog fork). This is a library-only initiative. All APIs below are targets unless explicitly identified as baseline.

## Goal and scope
Build a reusable, app-agnostic native UI overlay SDK for iOS and Android: configurable dialog and toast renderers, predictable application-window layering, native interaction and lifecycle, and measured performance. Keep existing exports and default behavior compatible. No application migration, adapters for business logic, app-specific themes/assets/fonts, customer configuration, deployment or application repositories. Web: preserve existing behavior; new native-overlay parity is out of scope. No arbitrary JSX, remote image loading, toast action buttons, or OS-wide overlay permission in this release.

## Baseline and constraints
Current package 0.12.0 uses Expo Modules; iOS UIKit and SPAlert/SPIndicator, Android ToastAndroid and the fork's Activity-backed Dialog. Existing interactive API is dialog/confirm/prompt/dismissAllDialogs. Legacy example uses Expo 47 / RN 0.70.5. Earlier smoke builds are not evidence of modern bare RN or release/runtime compatibility. Keep previous native rendering paths until the new paths pass regression tests.

## Parts and dependencies
| Part | Work | Depends on | Exit gate |
|---|---|---|---|
| [01](tasks/PART_01_FOUNDATION.md) | Foundation & compatibility | baseline | Modern bare RN and Expo release builds and window feasibility evidence |
| [02](tasks/PART_02_THEME_ENGINE.md) | Public API & theme engine | 01 | Typed, versioned contract, validated merge and capability behavior |
| [03](tasks/PART_03_OVERLAY_COORDINATOR.md) | Overlay coordinator v2 | 02 | Window/focus/touch/queue vertical slice on both platforms |
| [04](tasks/PART_04_DIALOG_RENDERER.md) | Custom dialog renderer | 03 | Generic dialog variants and interaction contract |
| [05](tasks/PART_05_TOAST_RENDERER.md) | Custom toast renderer | 03 | Native banners/pills, lifecycle and modal layering |
| [06](tasks/PART_06_LIFECYCLE.md) | Lifecycle & interaction hardening | 04, 05 | Race, suspend/resume, cleanup and exact-once tests |
| [07](tasks/PART_07_THEME_LAB.md) | Theme Lab & developer experience | 06 | Independent runnable showcase and integration guide |
| [08](tasks/PART_08_RELEASE.md) | Performance, QA & release | 07 | Recorded evidence against all release criteria |

```mermaid
flowchart TD
  P1[01 Foundation] --> P2[02 API and themes]
  P2 --> P3[03 Coordinator]
  P3 --> P4[04 Dialog]
  P3 --> P5[05 Toast]
  P4 --> P6[06 Hardening]
  P5 --> P6
  P6 --> P7[07 Theme Lab]
  P7 --> P8[08 QA and release]
```

Parts 04 and 05 may run in parallel on disjoint files; iOS/Android work may be parallel after shared contract review. Coordinator/shared contracts have one integration owner. Do not silently change the contract from a platform branch.

## Mandatory gates
- G1 after 01: evidence of release builds, module resolution, and modal-safe Android toast feasibility; stop dependent work if blocker persists.
- G2 after 06: both renderers plus lifecycle/coexistence, regression and native device scenarios pass; failures remain explicit.
- G3 after 08: all release criteria pass, compatibility claims supported, reproducible package and real-device QA; publishing/merging requires explicit authorization.
Automate build/test gates; human verification is necessary when hardware or product decisions are required. No simulated success or unchecked completion.

## Authoritative documents
[Architecture](ARCHITECTURE.md) · [API](API_CONTRACT.md) · [Theme](THEME_CONTRACT.md) · [Lifecycle](OVERLAY_LIFECYCLE.md) · [Performance](PERFORMANCE_REQUIREMENTS.md) · [Acceptance](ACCEPTANCE_CRITERIA.md) · [Compatibility](COMPATIBILITY_MATRIX.md) · [State](PROJECT_STATE.md) · [Decisions](DECISIONS.md).
Follow [agent protocol](../AGENTS.md). Update state and evidence per part; planned work is not implemented functionality.

Maintainer exception (2026-12-01): Part 02 development is authorized before Part 01 tests; G1 remains open and release criteria are unchanged. See ADR-017.

Maintainer continuation (2026-12-01): Part 03 development authorized with earlier validation gates still open. No release or production compatibility claim; see ADR-022.

Maintainer continuation (2026-12-01): Parts 04 and 05 implemented sequentially as stacked branches; actual device gates remain open, no merge/release. See ADR-027–030.

Maintainer continuation (2026-12-01): Parts 06/07 authorized sequentially despite open runtime verification. G2 remains open; ADR-031–033 and PART_06_VERIFICATION.md.

Part 07 candidate: modern Foundation fixture Theme Lab and integration guide added. G1/G2 open; no example runtime or release verification claim. Part 08 remains pending.


> Maintainer scope update (2026-12-01): `example/` is now the only maintained example. The separate fixed-version Foundation Expo/bare fixtures and their dedicated CI were removed. Earlier fixture references/results are historical, not current commands or successful compatibility evidence. Use [example guide](../example/README.md) for current setup. Modern Expo/bare verification remains NOT RUN; G1/G2 stay open.
