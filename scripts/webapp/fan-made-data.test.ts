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
    expect(asked).toEqual([`https://api.cloudflare.com/client/v4/accounts/account/r2/buckets/${FAN_MADE_BUCKETS.production}/objects/held`, `https://api.cloudflare.com/client/v4/accounts/account/r2/buckets/${FAN_MADE_BUCKETS.production}/objects/absent`]);
  });

  it("reads the site when either secret is missing", () => {
    expect(releaseStore({}).name).toBe(SITE);
    expect(releaseStore({ CLOUDFLARE_API_TOKEN: "token" }).name).toBe(SITE);
  });
});
