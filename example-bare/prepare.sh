#!/usr/bin/env bash
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
# Generate the official CLI native host only once, never overwrite local native edits.
if [[ ! -d "$HERE/android" && ! -d "$HERE/ios" ]]; then
  (
    cd "$TMP"
    npx --yes @react-native-community/cli@20.0.0 init BurntBare --version 0.83.10 --skip-install --skip-git-init
  )
  test -d "$TMP/BurntBare/android" && test -d "$TMP/BurntBare/ios"
  mv "$TMP/BurntBare/android" "$HERE/android"
  mv "$TMP/BurntBare/ios" "$HERE/ios"
  cp "$TMP/BurntBare/Gemfile" "$HERE/Gemfile"
elif [[ ! -d "$HERE/android" || ! -d "$HERE/ios" ]]; then
  echo "Incomplete generated native projects. Restore both directories before retrying." >&2; exit 1
fi
# Copy the existing shared playground, but ensure the actual packaged module is exercised.
mkdir -p "$HERE/screens"
for name in App.tsx ThemeLab.tsx themeLabExamples.ts OverlayExamples.tsx behaviorScenarios.ts LegacyExamples.tsx LabUI.tsx nativeDiagnostics.ts; do
  cp "$ROOT/example/$name" "$HERE/screens/$name"
done
printf '%s\n' 'export {inspectNativeTransport} from "burnt/build/v2/transport.native";' > "$HERE/screens/nativeDiagnostics.native.ts"
# Native-only host: no web Toaster dependency resolution in the app.
python3 - "$HERE/screens/App.tsx" <<'PY'
import sys
from pathlib import Path
p=Path(sys.argv[1])
s=p.read_text().replace('import {Toaster} from "burnt/web";','').replace('<Toaster theme="light"/>','')
p.write_text(s)
PY
# Root dependencies installed separately; build the exact checkout, not registry Burnt.
(cd "$ROOT" && npm run build && npm pack --ignore-scripts --pack-destination "$TMP")
archive="$(find "$TMP" -maxdepth 1 -name 'burnt-*.tgz' -print)"
test -f "$archive"
cp "$archive" "$HERE/burnt-local.tgz"
cd "$HERE"
# Re-resolve the local archive on every prepare; lockfile changes must be reviewed.
# A local file dependency can have different integrity after each SDK commit.
# Re-resolve the file dependency instead of trusting an old local archive integrity.
if [[ -f package-lock.json ]]; then npm uninstall burnt --ignore-scripts; fi
npm install ./burnt-local.tgz --save-exact

node scripts/verify-no-expo.cjs
npx --no-install react-native config > autolinking.json
node scripts/check-autolink.cjs
npm run typecheck
