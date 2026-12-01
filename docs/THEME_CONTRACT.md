# Generic theme contract (v2 candidate, Part 02)

The same JSON-compatible contract is accepted by both platforms. No consumer names, assets, or business themes in Burnt. Keep built-in default appearance and locale-neutral configuration; callers inject localized labels and validation strings. Legacy fallback labels remain backward compatible; document them and allow overrides.

## Registry and merge
Merge immutable snapshots: built-in defaults -> global kind theme -> named theme -> per-call override. Register named dialog/toast themes once, allow atomic replacement; future requests see new versions, existing queued/visible requests retain snapshot unless explicitly updated. Unknown theme id is a typed error. Deep merge plain objects only, arrays replaced (not concatenated), undefined omitted, null only clears explicitly nullable tokens. Validate finite numbers, bounds, known enums, colors and allowed keys; reject unknown keys. No functions, React nodes, remote resources or prototype pollution keys in descriptors. Configuration readiness must be awaitable before native requests; avoid races on startup.

```ts
type BurntIcon =
 | { type: 'none' }
 | { type: 'sfSymbol'; name: string; tint?: string; size?: number; fallback?: AssetIcon }
 | AssetIcon;
type AssetIcon = {
 type: 'asset'; ios?: string; android?: string;
 tint?: string; size?: number; mode?: 'template' | 'original';
};
type BurntTextStyle = {
 font?: { ios?: { family: string }; android?: { resource: string }; fallback?: 'system' };
 fontSize?: number; fontWeight?: 'normal' | 'bold' | '100' | '200' | '300' | '400' | '500' | '600' | '700' | '800' | '900'; color?: string;
 lineHeight?: number; numberOfLines?: number; alignment?: 'start' | 'center' | 'end';
};
type Insets = number | { top?: number; right?: number; bottom?: number; left?: number };
type Width = number | 'full' | `${number}%`;
```
SF Symbols are iOS-specific; Android uses declared fallback or deterministic neutral/no-icon fallback. App-bundled assets only: iOS asset catalog/PDF or image; Android drawable/vector with resource keep rules for dynamic lookup. Font names/resource identifiers may differ by platform; use system fallback and bounded cache. Missing assets/fonts produce non-sensitive diagnostics and safe fallback. Do not hard-code application assets. URI support deferred.

## Dialog token groups
| Group | Target tokens |
|---|---|
| surface | backgroundColor, cornerRadius, padding, width, maxWidth, maxHeight, borderColor, borderWidth |
| backdrop | color, opacity |
| layout | variant standard/watermark/leading; spacing, scrollable, content alignment |
| icon | descriptor, placement top/watermark/leading, size, opacity, tint |
| header | separator visible/color/width, spacing |
| typography | title, message, action, field text/placeholder/error styles |
| actions | layout auto/row/column, gap, minHeight, radius, named appearance variants (fill/border/text), wrap |
| fields | background, border, radius, minHeight, textareaHeight, placeholder, validation message |
| animation | duration, transition, reduce-motion behavior |
| accessibility | labels and identifier policy (not user-visible identity) |

Keep role (default/cancel/destructive) separate from appearance (arbitrary registered name); support legacy warning style without expanding business enums. Allow optional title without reserving empty layout. Use scrollable content region and reachable footer, adapt to keyboard and small heights; if fixed footer cannot fit, use documented accessible fallback. Long localized titles wrap; accessibility scaling may switch row to column. Minimum interactive targets 44pt/48dp unless larger OS scaling requires more.

## Toast tokens
| Group | Target tokens |
|---|---|
| layout | pill/banner (legacy native path separate); position top/bottom; safe-area offset; width/maxWidth |
| surface | backgroundColor, cornerRadius, padding, border, shadow |
| typography | titleStyle, messageStyle, maxLines, wrap, truncation policy |
| icon | descriptor, size, tint |
| interaction | tapToDismiss, swipeToDismiss, animation, reduce motion |
| overlay | toastLayer above/below dialog, no input focus stealing |

Defaults may differ by platform only where documented. Semantic parity is required; identical physical pixels are not promised. Logical units: iOS pt / Android dp; text iOS scaled pt / Android sp. Width percentages refer to usable safe-area/window width; max constraints win. Opacity 0–1, radius/insets nonnegative, text styles allow Dynamic Type/font scale. No arbitrary negative offsets or unlimited images. Keep design examples generic and free of application assets.

## Contract tests
Golden normalized payloads shared between JS and native fixtures; merge precedence, snapshots, null/undefined, arrays, color parsing (document hex format/alpha), invalid units/limits, missing assets, resource shrink, font fallback, large font, RTL-safe layout, theme updates and legacy default rendering. Part 02 finalizes precise schemas and records decisions; later parts may not introduce unreviewed tokens.

## Implemented rules and limits
- configure({dialog:{theme,themeId},toast:{theme,themeId}}) merges the specified global patch, atomically across both kinds; omitted keys leave prior state. theme:null clears global overrides; themeId:null clears default named selection. Named theme IDs must already exist. registerTheme atomically replaces full registered definition; max 64 per kind, ERR_THEME_REGISTRY_FULL on a new ID above limit. All IDs are 1–80 ASCII identifier characters [A-Za-z0-9][A-Za-z0-9_.:-]*, reserved prototype keys excluded.
- resolveTheme(kind,{themeId,theme}) returns deep-frozen independent snapshot; themeId:null opts out of global named selection for this request. Unknown theme ID -> ERR_UNKNOWN_THEME. No native call is needed to configure/register/resolve.
- Plain enumerable own data properties only; undefined omitted, nonplain values, accessors, symbols, unknown keys, functions and prototype pollution keys rejected. Arrays replace, not concatenate. Icon descriptor is an atomic discriminated value (including fallback); insets number vs object replaces incompatible shape. Explicit nullable font/descriptor/borderColor clear customization; other null invalid.
- Color canonical #RRGGBB or #RRGGBBAA (alpha last, uppercase). No named/dynamic platform colors in v2; legacy color handling unchanged. Width 1–4096 logical units, full, or 0–100% exclusive zero, up to two decimal places. Insets/radius/spacing 0–512, opacity 0–1, border 0–32, font size 1–128, lineHeight 1–256, icon size 1–512. Animation duration milliseconds 0–2000; toast duration seconds. Interactive minHeight >=44 with Android renderer required to enforce at least 48dp.
- Assets require at least one platform ID; iOS bundle name (not URL/path), Android lowercase resource identifier. Font descriptor requires a platform font and defaults to system fallback; SF symbol fallback is an asset or no icon. These are validated references, not a claim of successful native lookup.
- Built-in custom defaults are fixed generic light dialog and dark banner snapshots in src/v2/theme.ts, distinct from legacy visuals. Named action appearance map max 32 keys; built-in default/cancel/destructive/warning always available after merge. Exact token names/bounds in src/v2/theme.types.ts and theme.schema.ts. Golden shared payloads in src/v2/__fixtures__. No consuming-app assets or themes.

Part 04: shared native style helpers parse alpha-last colors, pt/dp widths, padding, system/bundled fonts and assets, reduced-motion entrance animation. Native dialog renderer uses these groups; whole-card scroll fallback for constrained height, Android API <26 uses system font. See PART_04_VERIFICATION.md for unverified and partial tokens/behaviors.

Part 05: native banner/pill style groups consumed. Pill fully rounds based on measured height; banner uses surface radius. maxLines caps title/message separately; Android shadow approximated by elevation with platform color support, not exact offset/opacity parity. See PART_05_VERIFICATION.md for native limitations and visual tests.

ADR-039: custom dialog default pins icon/title/separator and action footer, with message and fields in the body viewport. If available height cannot accommodate fixed chrome plus min(body intrinsic height,44pt/dp), outer whole-card scrolling guarantees reachable controls. No new token; scrollable:false cannot hide overflow. Watermark/leading placement is in the header. Legacy APIs unchanged.
