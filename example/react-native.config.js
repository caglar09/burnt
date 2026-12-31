const path = require("path");
// Autolink the library from this repository, not from a published package.
module.exports = {
  dependencies: { burnt: { root: path.resolve(__dirname, "..") } },
};
