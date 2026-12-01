# Part 02 verification
From root:
```sh
corepack yarn@1.22.22 install --frozen-lockfile
corepack yarn@1.22.22 build
corepack yarn@1.22.22 test --watch=false --runInBand
swiftc ios/Overlay/OverlayDescriptorV2.swift tests/contracts/main.swift -o /tmp/burnt-contract
/tmp/burnt-contract src/v2/__fixtures__
```
Kotlin: run `:burnt:testDebugUnitTest` in the modern Android fixture after Part 01 install/build, or use the JVM-only Kotlin job in .github/workflows/v2-contract.yml (org.json/JUnit pinned, no Android device). Shared fixtures are exact JS-normalized envelopes; Swift/Kotlin check decode and version rejection, not native token rendering. Native resource lookup, renderer integration, event generation, queue/focus/IME and actual OS behavior are deferred. Test matrix results must be recorded with SHA, environment, commands and output. Part 01 remains unverified by explicit maintainer decision; do not report it as complete.

## API smoke example (configuration works without native v2)
```ts
import * as Burnt from "burnt";
await Burnt.registerTheme("dialog","sample",{
  surface:{backgroundColor:"#FFFFFF",cornerRadius:20},
  actions:{appearances:{accent:{backgroundColor:"#2563EB",text:{color:"#FFFFFF"}}}},
});
await Burnt.configure({dialog:{themeId:"sample",theme:{layout:{spacing:12}}}});
const theme = Burnt.resolveTheme("dialog",{theme:{surface:{cornerRadius:24}}});
const caps = Burnt.getCapabilities();
if (caps.dialogTheming && caps.dialogHandles) {
  const handle=Burnt.showDialog({title:"Continue?",actions:[{id:"ok",title:"OK",appearance:"accent"}]});
  await handle.result;
}
// On Part 02 native binaries this capability is false; use existing legacy APIs.
```

### Dependency-independent v2 smoke
```sh
npm exec --yes --package=typescript@5.8.3 -- tsc --strict --target ES2020 --module commonjs --rootDir . --outDir /tmp/burnt-v2 tests/contracts/require.d.ts src/v2/overlay.ts src/v2/transport.native.ts
node tests/contracts/smoke.cjs /tmp/burnt-v2
```
This checks v2 JS modules and representative golden payload/handle behavior without installing root dependencies. It is not a substitute for package build, Jest, or native integration. The frozen-lockfile requirement remains unchanged.
