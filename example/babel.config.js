const path = require("path");
module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
    plugins: [
      [
        "module-resolver",
        {
          extensions: [".tsx", ".ts", ".js", ".json"],
          alias: {
            // For development, we want to alias the library to the source
            // (no .tsx: let Metro pick the platform variant, so iOS gets web.native.tsx)
            "burnt/web": path.join(__dirname, "..", "src", "web"),
            "^burnt$": path.join(__dirname, "..", "src", "index.ts"),
          },
        },
      ],
    ],
  };
};
