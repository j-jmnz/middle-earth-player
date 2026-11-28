module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      ["babel-preset-expo", { jsxImportSource: "nativewind" }],
      "nativewind/babel",
    ],
    // vary-app-manifest keeps the web build's inlined app config out of a stale Metro cache (the file says how).
    plugins: ["./plugins/babel-inline-sql.js", "./scripts/metro/vary-app-manifest.cjs"],
  };
};
