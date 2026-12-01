# Burnt contributor / coding-agent instructions

Read [master plan](docs/MASTER_PLAN.md), [state](docs/PROJECT_STATE.md), [decisions](docs/DECISIONS.md) and the selected part before changing code. Work only in this repository, not consuming application repositories. Do not add app-specific business themes, assets, or adapters. Existing native dialog fork is baseline, not completion of this plan.

## Execution protocol
1. Inspect actual branch and source; do not assume docs are implementation. Select next unblocked part, record status in PROJECT_STATE and confirm dependency gates.
2. Use a focused branch/commit per part, preserve unrelated changes. Follow contracts; if a new token/API or incompatible change is necessary, record an ADR and review before implementation. Parallel iOS/Android and renderer work only with agreed schema and disjoint ownership; shared coordinator changes require integration review.
3. Implement smallest testable vertical slice first. Add tests for failure and success paths; native UI mutations on main/UI thread; handle lifecycle and missing native module safely. No private Android window reflection or SYSTEM_ALERT_WINDOW.
4. Run relevant JS/build/native checks and manual/device cases; record exact commands, commit, environment and observed results. Mark unavailable tests NOT RUN or BLOCKED. Do not fake tests, suppress failing checks, weaken integrity checks, or treat CI compilation as runtime proof.
5. Update acceptance evidence, state and decisions, commit focused changes and only push/merge/publish within user authorization. Stop at failed gates; resolve blocker or document explicit exception. Do not mark a part done with unresolved required tests.
6. Keep renderer independent of app business logic; native transport thin; preserve legacy APIs and web behavior. Never include user input, messages, credentials or sensitive payloads in logs.

Plan docs are targets; don't present examples as supported APIs until implemented and tested. Hardware tests may require maintainer assistance. No release publication or merge by default.
