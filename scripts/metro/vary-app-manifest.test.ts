// The web build's inlined app config varies the Metro cache (scripts/metro/vary-app-manifest.cjs): issue #325, where a desktop release
// built from a carried cache said it was 0.8.0 and offered 0.8 as a new version.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, "../..");
const plugin = require("./vary-app-manifest.cjs") as { FINGERPRINT_ENV: string; fingerprintAppManifest: (root: string) => string };
// @babel/core ships no types; the test needs only transformSync's metadata.
const { transformSync } = require("@babel/core") as { transformSync: (code: string, options: object) => { metadata?: unknown } | null };

type Dim = { scheme: string; name: string };

// The cache dimensions a transform reports for `code`, on `platform`, with only this plugin.
function dimsOf(code: string, platform: string): Dim[] {
  const result = transformSync(code, { filename: path.join(ROOT, "x.js"), babelrc: false, configFile: false, caller: { name: "metro", platform }, plugins: [plugin] });
  return ((result?.metadata as { cacheVary?: Dim[] } | undefined)?.cacheVary ?? []).map(({ scheme, name }) => ({ scheme, name }));
}

const saved = process.env.APP_VERSION;
afterEach(() => {
  if (saved === undefined) delete process.env.APP_VERSION;
  else process.env.APP_VERSION = saved;
});

describe("vary-app-manifest", () => {
  it("marks a web file that reads APP_MANIFEST as varying on the config's fingerprint", () => {
    expect(dimsOf("export const m = process.env.APP_MANIFEST;", "web")).toEqual([{ scheme: "env", name: plugin.FINGERPRINT_ENV }]);
  });

  it("leaves a native transform and a file that does not read it alone", () => {
    expect(dimsOf("export const m = process.env.APP_MANIFEST;", "ios")).toEqual([]);
    expect(dimsOf("export const m = 1;", "web")).toEqual([]);
  });

  it("gives each stamped version its own fingerprint", () => {
    process.env.APP_VERSION = "0.8.0";
    const old = plugin.fingerprintAppManifest(ROOT);
    process.env.APP_VERSION = "0.16.0";
    expect(plugin.fingerprintAppManifest(ROOT)).not.toBe(old);
  });

  it("is in the Babel config, and metro.config.js sets the fingerprint", () => {
    expect(readFileSync(path.join(ROOT, "babel.config.js"), "utf8")).toContain("./scripts/metro/vary-app-manifest.cjs");
    expect(readFileSync(path.join(ROOT, "metro.config.js"), "utf8")).toContain("process.env[FINGERPRINT_ENV] = fingerprintAppManifest(__dirname)");
  });

  it("covers the file the app reads its version from: expo-constants' web module still reads process.env.APP_MANIFEST", () => {
    const web = path.join(path.dirname(require.resolve("expo-constants/package.json", { paths: [ROOT] })), "build/ExponentConstants.web.js");
    expect(readFileSync(web, "utf8")).toContain("process.env.APP_MANIFEST");
  });
});
