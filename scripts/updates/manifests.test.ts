import { generateKeyPairSync, verify } from "node:crypto";

import { describe, expect, it } from "vitest";

import { parseManifest, verifySignature } from "../../updates/desktop-manifest.ts";
import { desktopRelease, phoneRelease, signDesktop, signPhone, sha256Hex } from "./manifests.ts";

const bytes = (text: string) => new TextEncoder().encode(text);

describe("desktopRelease", () => {
  it("lists every file by hash and returns the files to upload", () => {
    const { manifest, uploads } = desktopRelease([{ path: "b/two.js", bytes: bytes("two") }, { path: "index.html", bytes: bytes("one") }], "1.2.3", 97, 1);
    const read = parseManifest(manifest);
    expect(read?.version).toBe("1.2.3");
    expect(Object.keys(read?.files ?? {})).toEqual(["b/two.js", "index.html"]);
    expect(read?.files["index.html"]).toEqual({ sha256: sha256Hex(bytes("one")), size: 3 });
    expect([...uploads.keys()].sort()).toEqual([sha256Hex(bytes("one")), sha256Hex(bytes("two"))].sort());
  });
  it("refuses a path the shell would refuse and an empty export", () => {
    expect(() => desktopRelease([{ path: "../x", bytes: bytes("x") }], "1.0.0", 1, 1)).toThrow(/Unsafe/);
    expect(() => desktopRelease([], "1.0.0", 1, 1)).toThrow();
    expect(() => desktopRelease([{ path: "a.js", bytes: bytes("x") }], "1.0.0", 1, 1)).toThrow(/index.html/);
  });
  it("signs so the shell's check accepts it and refuses other bytes", () => {
    const { publicKey, privateKey } = generateKeyPairSync("ed25519");
    const { manifest } = desktopRelease([{ path: "index.html", bytes: bytes("a") }], "1.0.0", 1, 1);
    const signature = signDesktop(bytes(manifest), privateKey.export({ type: "pkcs8", format: "pem" }).toString());
    const pub = publicKey.export({ type: "spki", format: "der" }).subarray(-32).toString("base64");
    expect(verifySignature(bytes(manifest), signature, pub)).toBe(true);
    expect(verifySignature(bytes(`${manifest} `), signature, pub)).toBe(false);
  });
});

describe("phoneRelease", () => {
  const launch = { bytes: bytes("bundle"), ext: "hbc", contentType: "application/javascript" };
  const asset = { bytes: bytes("png"), ext: "png", contentType: "image/png" };
  it("names the runtime, the versions and each asset's hash and address", () => {
    const { manifest, uploads } = phoneRelease({ runtime: "abc", base: "https://u.example", launch, assets: [asset], engine: 97, protocol: 1, id: "id-1", createdAt: "2026-01-01T00:00:00.000Z" });
    const read = JSON.parse(manifest) as { runtimeVersion: string; extra: { versions: unknown }; launchAsset: { url: string; hash: string; key: string }; assets: { url: string }[] };
    expect(read.runtimeVersion).toBe("abc");
    expect(read.extra.versions).toEqual({ engine: 97, protocol: 1 });
    expect(read.launchAsset.url).toBe(`https://u.example/assets/${sha256Hex(launch.bytes)}`);
    expect(read.launchAsset.hash).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(read.launchAsset.key).toMatch(/^[0-9a-f]{32}$/);
    expect(read.assets).toHaveLength(1);
    expect(uploads.size).toBe(2);
  });
  it("signs with RSA-SHA256", () => {
    const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const signature = signPhone(bytes("manifest"), privateKey.export({ type: "pkcs8", format: "pem" }).toString());
    expect(verify("sha256", bytes("manifest"), publicKey, Buffer.from(signature, "base64"))).toBe(true);
  });
});
