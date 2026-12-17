import { generateKeyPairSync, sign } from "node:crypto";

import { describe, expect, it } from "vitest";

import { laterVersion, MAX_FILES, parseManifest, safePath, verifySignature } from "./desktop-manifest.ts";

const HASH = "a".repeat(64);
const manifest = (change: Record<string, unknown> = {}) => JSON.stringify({ version: "1.5.0", engine: 12, protocol: 1, files: { "index.html": { sha256: HASH, size: 10 } }, ...change });

describe("safePath", () => {
  it("accepts a relative path and refuses climbing, absolute, backslash, empty and control paths", () => {
    expect(safePath("_expo/static/js/web/entry-abc.js")).toBe(true);
    for (const path of ["", "/index.html", "../x", "a/../b", "a//b", "a\\b", "a/./b", "a\0b", "a\nb", "x".repeat(301)]) expect(safePath(path)).toBe(false);
  });
});

describe("parseManifest", () => {
  it("reads a manifest with its files", () => {
    expect(parseManifest(manifest())).toEqual({ version: "1.5.0", engine: 12, protocol: 1, files: { "index.html": { sha256: HASH, size: 10 } } });
  });

  it("refuses text that is not a manifest, a bad version, a bad hash, an unsafe path, no index and too many files", () => {
    expect(parseManifest("not json")).toBeNull();
    expect(parseManifest("[]")).toBeNull();
    expect(parseManifest(manifest({ version: "1.5" }))).toBeNull();
    expect(parseManifest(manifest({ engine: -1 }))).toBeNull();
    expect(parseManifest(manifest({ files: { "index.html": { sha256: "xyz", size: 1 } } }))).toBeNull();
    expect(parseManifest(manifest({ files: { "index.html": { sha256: HASH, size: 1 }, "../x": { sha256: HASH, size: 1 } } }))).toBeNull();
    expect(parseManifest(manifest({ files: { "a.js": { sha256: HASH, size: 1 } } }))).toBeNull();
    const many = Object.fromEntries(Array.from({ length: MAX_FILES + 1 }, (_, i) => [`f${i}.js`, { sha256: HASH, size: 1 }]));
    expect(parseManifest(manifest({ files: { "index.html": { sha256: HASH, size: 1 }, ...many } }))).toBeNull();
    expect(parseManifest(manifest({ files: { "index.html": { sha256: HASH, size: 600 * 1024 * 1024 + 1 } } }))).toBeNull();
  });
});

describe("verifySignature", () => {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const raw = publicKey.export({ format: "der", type: "spki" }).subarray(-32).toString("base64");
  const bytes = Buffer.from(manifest());
  const signature = sign(null, bytes, privateKey).toString("base64");

  it("accepts the signature of the exact bytes by the key", () => {
    expect(verifySignature(bytes, signature, raw)).toBe(true);
    expect(verifySignature(bytes, `${signature}\n`, raw)).toBe(true);
  });

  it("refuses changed bytes, another key, a bad signature and a bad key, without throwing", () => {
    expect(verifySignature(Buffer.from(manifest({ version: "9.9.9" })), signature, raw)).toBe(false);
    const other = generateKeyPairSync("ed25519").publicKey.export({ format: "der", type: "spki" }).subarray(-32).toString("base64");
    expect(verifySignature(bytes, signature, other)).toBe(false);
    expect(verifySignature(bytes, "AAAA", raw)).toBe(false);
    expect(verifySignature(bytes, signature, "")).toBe(false);
    expect(verifySignature(bytes, signature, "not base64!")).toBe(false);
  });
});

describe("laterVersion", () => {
  it("compares plain semver and never calls anything else later", () => {
    expect(laterVersion("1.5.0", "1.4.9")).toBe(true);
    expect(laterVersion("1.10.0", "1.9.0")).toBe(true);
    expect(laterVersion("1.5.0", "1.5.0")).toBe(false);
    expect(laterVersion("1.4.0", "1.5.0")).toBe(false);
    expect(laterVersion("2.0.0-rc", "1.0.0")).toBe(false);
    expect(laterVersion("1.0.0", "unknown")).toBe(false);
  });
});
