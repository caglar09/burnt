const path=require("path");
module.exports = {
  dependency: {
    platforms: {
      ios: { podspecPath: path.join(__dirname,"ios/Burnt.podspec") },
      android: {
        sourceDir: path.join(__dirname,"android"),
        packageImportPath: "import expo.modules.burnt.BurntPackage;",
        packageInstance: "new BurntPackage()"
      }
    }
  }
};
