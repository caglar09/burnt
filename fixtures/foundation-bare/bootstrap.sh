#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$root"
corepack yarn@1.22.22 build
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
npm pack --ignore-scripts --pack-destination "$tmp"
cd "$root/fixtures/foundation-bare"
if [[ -e BurntBare ]]; then
  echo 'BurntBare already exists; refusing to overwrite.' >&2
  exit 1
fi
npx --yes @react-native-community/cli@20.0.2 init BurntBare --version 0.83.10 --skip-install
cd BurntBare
cp "$tmp"/burnt-*.tgz burnt-local.tgz
npm install --save-exact expo@55.0.32 expo-modules-core@55.0.27 ./burnt-local.tgz
rm -f App.tsx # generated RN template only, never an existing project
cp "$root/fixtures/foundation-expo/App.js" App.js
cp "$root/fixtures/foundation-expo/ThemeLab.tsx" ThemeLab.tsx
cp "$root/fixtures/foundation-expo/themeLabExamples.ts" themeLabExamples.ts
# The fixture's probe is optional; Expo native module linking must be wired
# manually against the SDK 55 native diffs before native builds.
node - <<'NODE'
for (const [name, version] of Object.entries({expo:'55.0.32','expo-modules-core':'55.0.27','react-native':'0.83.10',react:'19.2.0'})) {
  if (require(name+'/package.json').version !== version) throw new Error('Version mismatch: '+name);
}
NODE
echo 'Bootstrap only: follow the README to complete native integration.'
