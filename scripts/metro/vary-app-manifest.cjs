// The web build's app config, kept out of a stale Metro cache (docs/releasing.md, Caches). On the web, babel-preset-expo inlines the public app
// config into each file that reads `process.env.APP_MANIFEST` (expo-constants' web module, which gives the app its version), but it marks no cache
// dimension for it, so a transform cache carried from one build to the next (the release workflow's, .github/actions/metro-cache) kept the config,
// and so the version, of the build that first filled it. metro.config.js sets FINGERPRINT_ENV to a hash of that config (fingerprintAppManifest), and
// the Babel plugin below marks those files as varying on it, the same way babel-preset-expo marks a file that inlines an EXPO_PUBLIC_ variable: a
// new version or an app.json edit transforms them again, and every other file keeps its cached transform.
const crypto = require("node:crypto");

const FINGERPRINT_ENV = "MEP_APP_MANIFEST_FINGERPRINT";
const PLUGIN_NAME = "vary-app-manifest";

/** A hash of the public app config babel-preset-expo inlines on the web, as `expo/config` reads it (app.config.js stamps APP_VERSION into it). */
function fingerprintAppManifest(projectRoot) {
  const { getConfig } = require("expo/config");
  const { exp } = getConfig(projectRoot, { isPublicConfig: true, skipSDKVersionRequirement: true });
  return crypto.createHash("sha1").update(JSON.stringify(exp)).digest("hex");
}

/** The Babel plugin: on the web, a file whose source names APP_MANIFEST varies on FINGERPRINT_ENV. A native transform is left alone. */
function varyAppManifestPlugin(api) {
  const web = api.caller((caller) => caller != null && caller.platform === "web");
  return {
    name: PLUGIN_NAME,
    pre(file) {
      if (!web || !file.code.includes("APP_MANIFEST")) return;
      // The shape babel-preset-expo's own addCacheVary writes (its build/cache-vary.js), which @expo/metro-config's cache reads.
      const dims = (file.metadata.cacheVary ??= []);
      if (!dims.some((dim) => dim.scheme === "env" && dim.name === FINGERPRINT_ENV)) dims.push({ scheme: "env", name: FINGERPRINT_ENV });
    },
    visitor: {},
  };
}

module.exports = varyAppManifestPlugin;
module.exports.FINGERPRINT_ENV = FINGERPRINT_ENV;
module.exports.fingerprintAppManifest = fingerprintAppManifest;
