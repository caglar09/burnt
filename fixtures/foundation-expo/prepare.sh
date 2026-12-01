#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
fixture="$root/fixtures/foundation-expo"
cd "$root"
corepack yarn@1.22.22 build
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
npm pack --ignore-scripts --pack-destination "$tmp"
mv "$tmp"/burnt-*.tgz "$fixture/burnt-local.tgz"
cd "$fixture"
# First run generates a real lockfile; commit it after review. CI does not
# claim reproducibility until the lockfile is checked in.
if [[ ! -f package-lock.json ]]; then
  npm install --package-lock-only
fi
npm ci
node - <<'NODE'
const fs = require('fs');
const path = require('path');
for (const [name, version] of Object.entries({expo:'55.0.32','expo-modules-core':'55.0.27','react-native':'0.83.10',react:'19.2.0'})) {
  const actual = require(name + '/package.json').version;
  if (actual !== version) throw new Error(name + ': ' + actual + ' != ' + version);
}
const installed = path.dirname(require.resolve('burnt/package.json'));
for (const file of ['build/index.js','ios/Burnt.podspec','android/build.gradle','expo-module.config.json']) {
  if (!fs.existsSync(path.join(installed,file))) throw new Error('Missing packed file: '+file);
}
if (fs.realpathSync(installed) !== fs.realpathSync('node_modules/burnt')) throw new Error('Expected local tarball installation');
const local = JSON.parse(fs.readFileSync('package-lock.json')).packages['node_modules/burnt'];
if (!local || !['file:burnt-local.tgz','file:./burnt-local.tgz'].includes(local.resolved)) throw new Error('Burnt is not resolved from the local tarball');
console.log('Fixture package and versions verified');
NODE
