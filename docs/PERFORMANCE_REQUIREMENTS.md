# Performance and measurement requirements

These are proposed engineering budgets, NOT measured gains. Part 01 records baseline; Part 08 measures same devices, release configuration, workload, thermal conditions and animation settings. Record hardware, OS, RN/Expo versions, build SHA, iterations, p50/p95/p99 and raw traces. No unqualified claims about memory/FPS or JS independence.

| Metric | Initial target |
|---|---|
| Warm custom toast call-to-first-visible frame p95 | <=100 ms on agreed reference device |
| Warm custom dialog call-to-first-visible frame p95 | <=150 ms on agreed reference device |
| 60 Hz frame budget | 16.67 ms; compare frame misses against baseline |
| 100 rapid toast requests | bounded queue; no crash/ANR; stale entries expire |
| 1,000 sequential open/close cycles | no retained host/window/controller/listener growth after quiescence |
| Concurrency | one active dialog + one toast per supported context by default |
| Promise results | exactly one terminal result per accepted request |
| JS rendering | no required React reconciliation for native overlay display or input |
| Startup/binary size | report incremental cold-start and packaged-size delta; review regression |

Separate JS call delay, transport enqueue, UI presentation and first visible frame. Measure cold and warm paths. Initial JS call and business callbacks still depend on JS thread; native view interaction may continue after presentation if main thread is responsive. Compare low-memory Android device and representative iPhone/iPad; report failures, not averages alone. Budgets may be revised only with documented evidence and decision.

## Instrumentation
iOS Instruments Time Profiler, Allocations, Leaks, Animation Hitches, signposts. Android Perfetto, Macrobenchmark/frame timing, Android Studio Memory Profiler, ANR evidence. Measure native RSS/PSS where relevant, JS heap separately; no false precision from a single snapshot. Use native timestamps and reproducible harness; no sensitive content.

## Implementation limits
Lazy host creation; reusable toast host per context with teardown on host loss; do not allocate new overlay window for every notification unless measured necessary. Bounded caches for font/asset resolution; no unbounded theme/timer/observer retention. No full-screen blur, huge bitmap or heavy compositing by default. One dialog backdrop. Native short alpha/translation animations honor reduce motion. No per-frame JS bridge calls. Avoid repeated drawable/font decoding and expensive synchronous work on UI thread. Release inactive views and resource caches on memory warning where safe.

## Report
Document test environment, baseline/current results, raw artifact location, regressions, thresholds, exceptions and decision in PROJECT_STATE. Missing hardware or missing measurements => NOT RUN/BLOCKED, not PASS. Build success is not a performance benchmark.
