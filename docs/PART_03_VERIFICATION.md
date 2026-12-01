# Part 03 verification

Status: candidate implementation; UI/device verification not yet run. Part 01/02 gates remain open; maintainer authorized starting 03. Only Burnt library and its generic fixture.

## Pure lane tests (no Expo/Android/UIKit dependencies)
From repository root:
```sh
swiftc ios/Overlay/OverlayLaneV2.swift tests/coordinator/swift/main.swift -o /tmp/burnt-lane
/tmp/burnt-lane
kotlinc android/src/main/java/expo/modules/burnt/overlay/OverlayLaneV2.kt tests/coordinator/kotlin/Main.kt -include-runtime -d /tmp/burnt-lane.jar
java -jar /tmp/burnt-lane.jar
```
Both suites cover independent lanes, queue limits, reject/replace, exact-instance dismissal, stale callbacks, terminal event order/sequence, drain, queued expiry, duration patch/reset, persistent and timeout. CI: .github/workflows/coordinator-v2.yml. UIKit typecheck on macOS does not prove app build. Android app compilation and iOS module/Expo bridge compilation require Part 01 fixture builds.

## Native fixture
Build example/ using its existing dependencies and local source. Open Overlay / lifecycle / queue examples. The historical internal probes are superseded in the example by public v2 renderer controls for root, RN Modal and nested RN Modal. Native bridge uses versioned JSON envelope with probe-only subset, separate onCoordinatorProbeEvent; normal getCapabilities still reports v2 renderer features false. No public v2 UI capability is advertised. Probe uses fixed native placeholder controls, not Part 04/05 visuals. Record id/instance/event sequence and actual UI observation; shown means attached/layout boundary in this probe, not measured first frame.

| Case | Expected | Actual |
|---|---|---|
| Dialog then toast / toast then dialog, aboveDialog | simultaneous, banner above, input remains focused when toast appears | NOT RUN |
| Both orders, belowDialog | dialog above toast; Android Activity decor fallback may be hidden by RN Modal | NOT RUN |
| Existing and nested RN Modal | dialog and above toast visible above existing app modal | NOT RUN |
| Open newer RN Modal during persistent toast | verify actual z-order; Android has no reliable public observer of unrelated windows | NOT RUN |
| Keyboard active; top/bottom banner | no input focus theft, outside taps reach underlying window; verify insets and IME | NOT RUN |
| Dialog dismissal | prior key window restored only when still valid; Android WM focus restoration; verify original input and newer modal | NOT RUN |
| Queue 10 toasts with persistent active | bounded reject/expiry, no stale terminal duplicates | NOT RUN |
| Replace same persistent ID, update duration | old instance replaced; update timer, no duplicate shown | NOT RUN |
| Background/scene disconnect/rotation/activity destruction | default dismiss and release host; no auto-resume | NOT RUN |
| Invalid/no host, runtime reload | controlled reject or hostLost, cleanup/no dead-runtime events | NOT RUN |

Android belowDialog fallback attaches banner to Activity decor only while a Burnt probe dialog is present; this may put it below RN Modal too. AboveDialog uses non-focusable application Dialog; it is recreated when the Burnt dialog host changes, with same instance/timer. Later RN modal layering and focus restoration are not guaranteed; do not mark gate passed or treat these as final renderer behavior without physical/emulator checks. iOS rejects ambiguous multi-scene foreground selection; explicit scene selection is not exposed in Part 03. Probe supports one host context per runtime and rejects owner changes while busy. Resume, swipe, full tokens/native asset/font resolution and final typed nested token conversion are deferred. Legacy paths are unchanged; probe/legacy coexistence must be tested before production flags enabled.

## Independent Android host compilation
```sh
SDK_JAR="$ANDROID_HOME/platforms/android-35/android.jar"
kotlinc android/src/main/java/expo/modules/burnt/overlay/OverlayDescriptorV2.kt android/src/main/java/expo/modules/burnt/overlay/OverlayLaneV2.kt android/src/main/java/expo/modules/burnt/overlay/OverlayCoordinatorV2.kt -cp "$SDK_JAR" -d /tmp/burnt-android-host.jar
```
Checks native API references and Kotlin host syntax, not Expo adapter or runtime behavior. UIKit host typecheck likewise excludes Expo adapter. Actual results recorded in acceptance/state docs.


> Maintainer scope update (2026-12-01): `example/` is now the only maintained example. The separate fixed-version Foundation Expo/bare fixtures and their dedicated CI were removed. Earlier fixture references/results are historical, not current commands or successful compatibility evidence. Use [example guide](../example/README.md) for current setup. Modern Expo/bare verification remains NOT RUN; G1/G2 stay open.
