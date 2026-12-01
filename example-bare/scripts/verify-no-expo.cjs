const fs=require("node:fs");
const path=require("node:path");
const {execFileSync}=require("node:child_process");
const root=path.resolve(__dirname,"..");
const installed=JSON.parse(execFileSync("npm",["ls","--all","--json"],{cwd:root,encoding:"utf8",maxBuffer:20*1024*1024}));
const forbidden=[];
function walk(node){
  for(const [name,dep] of Object.entries(node.dependencies||{})){
    if(name==="expo"||name.startsWith("expo-")||name.startsWith("@expo/"))forbidden.push(name);
    walk(dep);
  }
}
walk(installed);
if(forbidden.length)throw Error("Expo packages found: "+[...new Set(forbidden)].join(", "));
const manifest=JSON.parse(fs.readFileSync(path.join(root,"node_modules/burnt/package.json"),"utf8"));
if(manifest.peerDependencies?.expo||manifest.dependencies?.["expo-modules-core"])throw Error("Expo dependency in installed Burnt manifest");
console.log("PASS: independent bare dependency graph contains no Expo packages.");
