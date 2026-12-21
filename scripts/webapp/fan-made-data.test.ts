// The store a release's pack reads its fan-made files from (fan-made-data.ts, releaseStore): the production bucket with the Cloudflare secrets, so a release lists the pushed pictures before its
// own web deploy, else the site. The bucket is read over a fake `fetch`: no request is made here.
import { describe, expect, it } from "vitest";

import { SITE } from "../build/pack-fan-made.ts";
import { FAN_MADE_BUCKETS } from "./deploy-config.ts";
import { releaseStore } from "./fan-made-data.ts";

describe("releaseStore", () => {
  it("reads the production bucket when the job has both Cloudflare secrets", () => {
    expect(releaseStore({ CLOUDFLARE_API_TOKEN: "token", CLOUDFLARE_ACCOUNT_ID: "account" }).name).toBe(FAN_MADE_BUCKETS.production);
  });

  it("is complete only as the bucket: a file the bucket lacks was never pushed, while the site may lag", () => {
    expect(releaseStore({ CLOUDFLARE_API_TOKEN: "token", CLOUDFLARE_ACCOUNT_ID: "account" }).complete).toBe(true);
    expect(releaseStore({}).complete).toBeUndefined();
  });

  it("takes a file from the bucket through Cloudflare's API, once, and says it holds it", async () => {
    const asked: string[] = [];
    const store = releaseStore({ CLOUDFLARE_API_TOKEN: "token", CLOUDFLARE_ACCOUNT_ID: "account" }, undefined, undefined, (url) => {
      asked.push(url);
      const held = url.endsWith("/held");
      return Promise.resolve({ status: held ? 200 : 404, arrayBuffer: () => Promise.resolve(new Uint8Array([1, 2]).buffer as ArrayBuffer), text: () => Promise.resolve("") });
    });
    expect(await store.get("held")).toEqual(new Uint8Array([1, 2]));
    expect(await store.holds("held")).toBe(true);
    expect(await store.holds("absent")).toBe(false);
    // The manifest is asked once, at the first `holds`: this bucket has none (404), so each file is read as before.
    expect(asked).toEqual([`https://api.cloudflare.com/client/v4/accounts/account/r2/buckets/${FAN_MADE_BUCKETS.production}/objects/held`, `https://api.cloudflare.com/client/v4/accounts/account/r2/buckets/${FAN_MADE_BUCKETS.production}/objects/files.json`, `https://api.cloudflare.com/client/v4/accounts/account/r2/buckets/${FAN_MADE_BUCKETS.production}/objects/absent`]);
  });

  it("holds every file the bucket's manifest and its listing both name with no read of it, and reads each once", async () => {
    const asked: string[] = [];
    const row = { key: "800001", publisher: "alep", sha256: "a".repeat(64), size: 10, width: 3, height: 4, type: "image/png" };
    // The manifest also names a file deleted from the bucket since the push: the listing lacks it, so it is asked for and found absent.
    const gone = { ...row, key: "800002", sha256: "c".repeat(64) };
    const store = releaseStore({ CLOUDFLARE_API_TOKEN: "token", CLOUDFLARE_ACCOUNT_ID: "account" }, undefined, undefined, (url) => {
      asked.push(url);
      const listing = url.includes("/objects?");
      const body = new TextEncoder().encode(listing ? JSON.stringify({ success: true, result: [{ key: row.sha256 }, { key: "files.json" }], result_info: null }) : JSON.stringify([row, gone]));
      return Promise.resolve({ status: listing || url.endsWith("/files.json") ? 200 : 404, arrayBuffer: () => Promise.resolve(body.buffer as ArrayBuffer), text: () => Promise.resolve("") });
    });
    expect([...((await store.known?.()) ?? [])]).toEqual([[row.sha256, { size: 10, width: 3, height: 4, type: "image/png" }]]);
    expect(await store.holds(row.sha256)).toBe(true);
    expect(await store.holds(gone.sha256)).toBe(false);
    expect(asked).toEqual([`https://api.cloudflare.com/client/v4/accounts/account/r2/buckets/${FAN_MADE_BUCKETS.production}/objects/files.json`, `https://api.cloudflare.com/client/v4/accounts/account/r2/buckets/${FAN_MADE_BUCKETS.production}/objects?per_page=1000`, `https://api.cloudflare.com/client/v4/accounts/account/r2/buckets/${FAN_MADE_BUCKETS.production}/objects/${gone.sha256}`]);
  });

  it("stops on a manifest that is not a list of rows, never reading it as an empty one", async () => {
    const body = new TextEncoder().encode("{}");
    const store = releaseStore({ CLOUDFLARE_API_TOKEN: "token", CLOUDFLARE_ACCOUNT_ID: "account" }, undefined, undefined, () => Promise.resolve({ status: 200, arrayBuffer: () => Promise.resolve(body.buffer as ArrayBuffer), text: () => Promise.resolve("") }));
    await expect(store.holds("a".repeat(64))).rejects.toThrow(/files\.json is not a list of picture rows/);
  });

  it("reads the site when either secret is missing", () => {
    expect(releaseStore({}).name).toBe(SITE);
    expect(releaseStore({ CLOUDFLARE_API_TOKEN: "token" }).name).toBe(SITE);
  });
});
