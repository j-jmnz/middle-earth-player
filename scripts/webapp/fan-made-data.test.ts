// The store a release's pack reads its fan-made files from (fan-made-data.ts, releaseStore): the production bucket with the Cloudflare secrets, so a release lists the pushed pictures before its
// own web deploy, else the site. No Wrangler call and no request is made here.
import { describe, expect, it } from "vitest";

import { SITE } from "../build/pack-fan-made.ts";
import { FAN_MADE_BUCKETS } from "./deploy-config.ts";
import { releaseStore } from "./fan-made-data.ts";

describe("releaseStore", () => {
  it("reads the production bucket when the job has both Cloudflare secrets", () => {
    expect(releaseStore({ CLOUDFLARE_API_TOKEN: "token", CLOUDFLARE_ACCOUNT_ID: "account" }).name).toBe(FAN_MADE_BUCKETS.production);
  });

  it("reads the site when either secret is missing", () => {
    expect(releaseStore({}).name).toBe(SITE);
    expect(releaseStore({ CLOUDFLARE_API_TOKEN: "token" }).name).toBe(SITE);
  });
});
