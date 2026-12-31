module.exports = {
  dependency: {
    platforms: {
      ios: {},
      android: {
        sourceDir: "android",
        packageImportPath: "import expo.modules.burnt.BurntPackage;",
        packageInstance: "new BurntPackage()"
      }
    }
  }
};
