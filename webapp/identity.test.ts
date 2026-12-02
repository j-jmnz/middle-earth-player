// The web app's origin never changes after the first public release (webapp/identity.ts): what names it must agree.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { WEBAPP_ORIGIN } from "./identity.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (file: string) => readFileSync(path.join(ROOT, file), "utf8");

describe("the web app's origin", () => {
  it("is the one the first release ships", () => {
    expect(WEBAPP_ORIGIN).toBe("https://ringsplayer.app");
  });

  it("is the production custom domain of the Worker, and the test site has none", () => {
    const toml = read("webapp/wrangler.toml");
    expect(toml).toContain(`routes = [{ pattern = "${new URL(WEBAPP_ORIGIN).hostname}", custom_domain = true }]`);
    expect(toml.split("[env.production]")[0]).not.toContain("custom_domain");
  });

  it("is where the release job checks the site it deployed", () => {
    expect(read(".github/workflows/release.yml")).toContain(`pnpm webapp smoke --url ${WEBAPP_ORIGIN}`);
  });
});
