// The release's reader of the language bucket's manifests (language-data.ts), over a fake Cloudflare API: a manifest is rows, a missing object is none, any other answer throws, and no secrets give no reader.
import { describe, expect, it } from "vitest";

import { manifestBody } from "./language-push.ts";
import { releaseManifests } from "./language-data.ts";
import type { ApiFetch } from "./bucket-api.ts";

const env = { CLOUDFLARE_API_TOKEN: "t", CLOUDFLARE_ACCOUNT_ID: "a" };
const row = { key: "01001", sha256: "b".repeat(64), size: 3, width: 1, height: 2 };
const answer = (status: number, text = ""): ApiFetch => () => Promise.resolve({ status, arrayBuffer: () => Promise.resolve(new TextEncoder().encode(text).buffer as ArrayBuffer), text: () => Promise.resolve(text) });

describe("the release's manifests", () => {
  it("gives no reader without the Cloudflare variables", () => {
    expect(releaseManifests({}, answer(200))).toBeNull();
    expect(releaseManifests({ CLOUDFLARE_API_TOKEN: "t" }, answer(200))).toBeNull();
  });

  it("reads the rows of a manifest, asking the production bucket's key", async () => {
    const urls: string[] = [];
    const read = releaseManifests(env, (url, init) => (urls.push(url), answer(200, manifestBody([row]))(url, init)), []);
    expect(await read?.("es")).toEqual([row]);
    expect(urls[0]).toMatch(/\/r2\/buckets\/ringsplayer-language\/objects\/es%2Ffiles\.json$/);
  });

  it("gives null for a missing manifest", async () => {
    expect(await releaseManifests(env, answer(404), [])?.("de")).toBeNull();
  });

  it("throws on a refused token, a damaged body and a dead network, never an empty list", async () => {
    await expect(releaseManifests(env, answer(403, "no"), [])?.("es")).rejects.toThrow(/status 403/);
    await expect(releaseManifests(env, answer(200, "{"), [])?.("es")).rejects.toThrow(/not JSON/);
    await expect(releaseManifests(env, () => Promise.reject(new Error("down")), [])?.("es")).rejects.toThrow(/down/);
  });
});
