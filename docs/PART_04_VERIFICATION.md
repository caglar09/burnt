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

Implementation limits: fixed header/footer now default when they fit; whole-card scroll is an accessibility fallback (ADR-039); scrollable:false is overridden for constrained iOS content, Android always provides reachable scrolling. Native Android font resource lookup requires API 26 (otherwise system). Android testID stored as View.tag, not equivalent to RN resource ID; verify automation tooling. Dynamic Type relayout while already visible, predictive back, IME selection/rotation, accessibility and exact resource shrinking need device evidence. Native animation is entrance-only; result after immediate teardown/focus restoration, not an exit animation. Legacy and custom dialog renderers cannot coexist; cross-path overlapping request rejects ERR_DIALOG_ACTIVE. No resume until Part 06. No consumer app changes.


> Maintainer scope update (2026-12-01): `example/` is now the only maintained example. The separate fixed-version Foundation Expo/bare fixtures and their dedicated CI were removed. Earlier fixture references/results are historical, not current commands or successful compatibility evidence. Use [example guide](../example/README.md) for current setup. Modern Expo/bare verification remains NOT RUN; G1/G2 stay open.

## Overflow regression matrix (maintainer follow-up)
Run the sole example app after a native rebuild. Theme Lab → Preview → Scroll & keyboard; use Theme to select standard, watermark and leading, maxHeight 50/70/90/full, scrollable on/off. Header (icon/title/separator) and footer (actions) remain fixed on ordinary body overflow. Only the message/fields/errors scroll. If chrome cannot fit or the body would be below min(intrinsic height,44pt/dp), the whole card scrolls instead. Short content must wrap to its intrinsic size. `scrollable:false` never hides overflowing actions/fields. All following cases are NOT RUN on device until recorded.

| Scenario | Expected |
|---|---|
| Long content | Reach Paragraph 25 and END OF CONTENT while the title/actions stay stationary; no clipped lines |
| 12 fields / long form | Every label/input reachable with keyboard hidden and visible, field 12 and both actions reachable |
| All six keyboard types | Correct native keyboard, focus each field, scroll to URL without losing entered values |
| Long textarea | Scroll inside to END OF TEXTAREA, scroll outside to following field/actions; Android edge gestures hand off to body scroll |
| Validation / scroll to first error | Fixed Continue with empty first field; scroll to invalid field and localized error; fix then submit |
| Small landscape / large system font / 50% cap | Content stays inside available safe area and above IME; actions remain reachable |
| Scrollable off + overflow | Overflow accessibility fallback enables scroll; short content does not require scrolling |

| Eight actions / 50% cap | Deliberately trigger whole-card fallback; Cancel and Action 7 remain reachable, no clipped body or footer. Restore height and verify fixed layout if it fits. |

Source and descriptor regression tests do not certify actual UIKit/Android measurement or nested gestures; record device/OS, keyboard and layout, screenshot/video evidence and PASS/FAIL.

Mirrored pure viewport policy tests cover short content, long body, keyboard resize, no body, fixed chrome overflow, threshold boundaries and a 900-height sweep. They verify sizing decisions, not actual platform UI measurement.
