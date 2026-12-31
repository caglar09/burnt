const fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const root=path.resolve(__dirname,"..");
const manifest=JSON.parse(fs.readFileSync(path.join(root,"package.json"),"utf8"));
for(const group of ["dependencies","devDependencies","peerDependencies"]){
  for(const name of Object.keys(manifest[group]||{}))assert(!/^(expo$|expo-|@expo\/)/.test(name),"Expo manifest dependency: "+name);
}
const files=[];
function scan(dir){for(const f of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,f.name);if(f.isDirectory()){if(!["build",".gradle"].includes(f.name))scan(p);}else if(/\.(swift|kt|m|mm|podspec|gradle|tsx?|js)$/.test(f.name))files.push(p);}}
for(const dir of ["ios","android","src"])scan(path.join(root,dir));
for(const p of files){
  const s=fs.readFileSync(p,"utf8");
  assert(!/import\s+ExpoModulesCore|import\s+expo\.modules\.kotlin|require\(["']expo-modules-core|dependency\s+['"]ExpoModulesCore|project\(['"]:expo-modules-core|ExpoModulesCorePlugin|expo-module-scripts/.test(s),"Expo runtime/build reference: "+p);
}
assert(!fs.existsSync(path.join(root,"expo-module.config.json")));
console.log("PASS: package manifests, source imports and build configuration do not require Expo.");
