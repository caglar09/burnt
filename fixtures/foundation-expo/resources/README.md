# Generic sample resources

Generated original check-mark icon, `burnt_lab_mark`, is fixture-only. ABeeZee Regular (SIL Open Font License 1.1) is fetched at build/setup time from google/fonts commit a8bc01c6dcb2933dca0f37180df6c516e226b346. Font and license Git blob digests are pinned and checked; the font and OFL notice are copied together. No runtime asset downloads. No assets shipped in the Burnt SDK package.

After native prebuild, run from repo root:
```sh
python3 fixtures/foundation-expo/resources/install.py --platform android
# On macOS with CocoaPods/xcodeproj installed:
python3 fixtures/foundation-expo/resources/install.py --platform ios
```
Android copies drawable, font, license and tools:keep resource XML into the generated application. iOS adds the imageset to the existing asset catalog, font/notice to the application resources phase and UIAppFonts to Info.plist. Re-run after expo prebuild --clean. For independent generated BurntBare, pass --app-dir fixtures/foundation-bare/BurntBare. Installer refuses unrelated app directory names.

Manual fallback if generated Xcode layout differs: add the generated font and license to the app target Copy Bundle Resources, add the PNG as `burnt_lab_mark` in the app asset catalog, add ABeeZee-Regular.ttf to UIAppFonts. Verify the actual PostScript family in a native build; system fallback if unavailable. Android API <26 falls back to system. Verify release shrinking and font selection physically. Do not claim native resources verified by a download or syntax check.
