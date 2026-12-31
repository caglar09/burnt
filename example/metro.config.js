const path = require("path");
const { getDefaultConfig, mergeConfig } = require("@react-native/metro-config");

const root = path.resolve(__dirname, "..");
const fromApp = path.join(__dirname, "index.js");

module.exports = mergeConfig(getDefaultConfig(__dirname), {
  watchFolders: [root],
  resolver: {
    nodeModulesPaths: [path.join(__dirname, "node_modules")],
    resolveRequest: (context, moduleName, platform) => {
      // Run the library from source.
      if (moduleName === "burnt") {
        return { type: "sourceFile", filePath: path.join(root, "src", "index.ts") };
      }
      // One copy of React: the app's, even for imports made from ../src.
      if (/^(react|react-native)(\/|$)/.test(moduleName)) {
        return context.resolveRequest({ ...context, originModulePath: fromApp }, moduleName, platform);
      }
      return context.resolveRequest(context, moduleName, platform);
    },
  },
});
