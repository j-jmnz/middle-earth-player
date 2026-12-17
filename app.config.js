// The app config is app.json; a release build stamps its version from APP_VERSION, which the release workflow sets from
// the tag (docs/agents/release-standards.md, Versioning). Without it the build keeps app.json's 0.0.0, a development build.
// Android's versionCode must grow with every release that installs over the last: major, minor and patch each get three
// digits, so 1.2.3 is 1002003 and the largest major that fits Android's limit (2100000000) is 2100. iOS takes the same
// number as its build number.
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

function versionCodeOf(version) {
  const match = SEMVER.exec(version);
  if (!match) throw new Error(`APP_VERSION must be <major>.<minor>.<patch>, not "${version}"`);
  const [major, minor, patch] = match.slice(1).map(Number);
  if (minor > 999 || patch > 999) throw new Error(`APP_VERSION ${version}: minor and patch stay under 1000`);
  return major * 1_000_000 + minor * 1_000 + patch;
}

function stamp(config, version) {
  if (!version) return config;
  const versionCode = versionCodeOf(version);
  return {
    ...config,
    version,
    android: { ...config.android, versionCode },
    ios: { ...config.ios, buildNumber: String(versionCode) },
  };
}

// Over-the-air updates (docs/releasing.md, Updates for installed apps): on only in a build made with UPDATES_URL, the address of the update server. Without it expo-updates is
// disabled and the app makes no update request; it says a new install is the way. The runtime version is the project's fingerprint, so an update reaches only builds with the same native code.
// An update is code the app runs, so the build carries the public certificate that checks each update's signature (updates/certificate.pem, made once by the owner: docs/releasing.md).
// `checkAutomatically` is NEVER: the app asks at launch itself, while Check for updates is on (src/screens/update/installer.ts).
const CERTIFICATE = "./updates/certificate.pem";

// A full build (PICTURES=full, the release workflow's full_pictures option: docs/releasing.md, Full builds) bundles every picture and takes no update: an update is lean and would leave
// its pictures out, so a full install is updated by installing the next full build.
function withUpdates(config, env, exists) {
  const url = env.UPDATES_URL;
  // scripts/desktop/shell.ts (shellDefines) takes the same values.
  if (env.PICTURES !== undefined && env.PICTURES !== "" && env.PICTURES !== "full") throw new Error(`PICTURES must be "full" or unset, not "${env.PICTURES}"`);
  if (!url || env.PICTURES === "full") return { ...config, updates: { enabled: false } };
  if (!/^https:\/\/[^/\s]+(\/\S*)?$/.test(url)) throw new Error(`UPDATES_URL must be an https address, not "${url}"`);
  if (!exists(CERTIFICATE)) throw new Error(`UPDATES_URL is set but ${CERTIFICATE} is missing: updates must be signed (docs/releasing.md)`);
  return {
    ...config,
    runtimeVersion: { policy: "fingerprint" },
    updates: {
      url,
      enabled: true,
      checkAutomatically: "NEVER",
      fallbackToCacheTimeout: 0,
      codeSigningCertificate: CERTIFICATE,
      codeSigningMetadata: { keyid: "main", alg: "rsa-v1_5-sha256" },
    },
  };
}

module.exports = ({ config }) => withUpdates(stamp(config, process.env.APP_VERSION), process.env, require("node:fs").existsSync);
module.exports.stamp = stamp;
module.exports.withUpdates = withUpdates;
module.exports.versionCodeOf = versionCodeOf;
