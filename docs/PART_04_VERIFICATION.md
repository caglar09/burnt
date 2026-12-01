# Part 04 — dialog renderer verification

Candidate native implementation, not a release gate PASS. Part 03 independent SDK host checks and old native smoke builds passed at 6483533, but modern Foundation builds failed and device layering remains unverified. Maintainer authorized Parts 04 and 05 in sequence.

## Automated
- Shared golden v2-dialog.json admission: title/message, unique actions/fields, appearance, maxLength and invalid schema. Run renderer-v2 workflow; no UIKit/Android dependency needed for admission.
- Coordinator-v2 SDK typecheck includes new renderer/style/validation sources. Native smoke builds exercise Expo adapter in the legacy fixture; modern fixture remains separate.
- Existing JS tests verify normalized descriptors and handle/event routing. Native admission validates critical business/shape fields, defensive style parsing bounds numbers/uses fallback rather than claiming full nested token validation. No payload logging.

## Device matrix (NOT RUN until evidence)
Use example/ Theme Lab dialog/prompt controls after rebuilding the native app. Record OS/device/build SHA and actual output.
| Case | Expected |
|---|---|
| Standard / watermark / leading | icon placement, optional title, separator, themed width and surface |
| Text + textarea | placeholder, label, keyboard/capitalization, required localized errors, empty value and cancel distinct |
| 1/2/4 actions | named appearance independent of role; disabled/loading noninteractive, duplicate tap ignored |
| Long localized message and labels | scroll reaches actions; row falls back to column for narrow/large font |
| UTF-16 + emoji + IME | no surrogate split; marked/composing text not truncated until commit; verify selection behavior |
| Custom bundled font / asset | system/no-icon fallback; verify Android keep rules in release |
| Focus/keyboard/RTL/accessibility | keyboard resize, focus restoration, screen-reader labels distinct from test IDs |
| Dismiss / queue / replacement | exact instance result, cleanup before terminal; legacy/custom mutual exclusion |

Implementation limits: whole-card scrolling fallback used rather than permanently fixed footer; scrollable:false is overridden for constrained iOS content, Android always provides reachable scrolling. Native Android font resource lookup requires API 26 (otherwise system). Android testID stored as View.tag, not equivalent to RN resource ID; verify automation tooling. Dynamic Type relayout while already visible, predictive back, IME selection/rotation, accessibility and exact resource shrinking need device evidence. Native animation is entrance-only; result after immediate teardown/focus restoration, not an exit animation. Legacy and custom dialog renderers cannot coexist; cross-path overlapping request rejects ERR_DIALOG_ACTIVE. No resume until Part 06. No consumer app changes.


> Maintainer scope update (2026-12-01): `example/` is now the only maintained example. The separate fixed-version Foundation Expo/bare fixtures and their dedicated CI were removed. Earlier fixture references/results are historical, not current commands or successful compatibility evidence. Use [example guide](../example/README.md) for current setup. Modern Expo/bare verification remains NOT RUN; G1/G2 stay open.
