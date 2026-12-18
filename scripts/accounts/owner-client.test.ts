// The owner's statistics page's script (accounts/owner-client.generated.ts) is the bundle of its sources as they are now: run `pnpm accounts owner-client` after a change to them.
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { bundleOwnerClient, OWNER_CLIENT_FILE, ownerClientModule } from "./owner-client.ts";

describe("the owner page's script", () => {
  it("is the bundle of accounts/owner-client.ts as it is now", async () => {
    const bundle = await bundleOwnerClient();
    // A boolean, so a stale file fails with the fix and not with two pages of minified code.
    expect(readFileSync(OWNER_CLIENT_FILE, "utf8") === ownerClientModule(bundle), "accounts/owner-client.generated.ts is stale: run pnpm accounts owner-client").toBe(true);
  });

  it("parses as a script, and holds no import and no closing script tag", async () => {
    const bundle = await bundleOwnerClient();
    expect(() => new Function(bundle)).not.toThrow();
    expect(bundle).not.toMatch(/\bimport\s*[({"']/);
    expect(bundle.toLowerCase()).not.toContain("</script");
  });
});
