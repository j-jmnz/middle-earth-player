// The app does not ship before its stats server (docs/architecture.md, Statistics; docs/releasing.md, Account server): `STATS_SERVER_LIVE` in src/screens/stats/host.ts is true only when stats/wrangler.toml holds
// real ids for the production target (the D1 database id; the route is the custom domain named there). The same change that fills the ids sets it.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { copiedFromTest, productionHost, unfilled } from "../stats/config.ts";

const ROOT = path.join(import.meta.dirname, "..", "..");
const HOST = readFileSync(path.join(ROOT, "src/screens/stats/host.ts"), "utf8");
const TOML = readFileSync(path.join(ROOT, "stats/wrangler.toml"), "utf8");

/** The value of `STATS_SERVER_LIVE` in the host file's source, or null when it is not a plain `true` or `false`. */
export function liveIn(source: string): boolean | null {
  const match = /^export const STATS_SERVER_LIVE = (true|false);$/m.exec(source);
  return match ? match[1] === "true" : null;
}

/** What stops the app from claiming the server is live: nothing when it is not; when it is, the production ids still to fill, a missing route and any id production shares with the test target. */
export function liveProblems(live: boolean, toml: string): string[] {
  if (!live) return [];
  const route = productionHost(toml) ? [] : ["the route of stats/wrangler.toml (production) is missing"];
  return [...unfilled(toml, "production").map((name) => `${name} in stats/wrangler.toml (production) is still a placeholder`), ...route, ...copiedFromTest(toml)];
}

describe("STATS_SERVER_LIVE", () => {
  it("is a plain constant in the host file", () => {
    expect(liveIn(HOST)).not.toBeNull();
  });

  it("is true only when the production target of stats/wrangler.toml holds real ids", () => {
    expect(liveProblems(liveIn(HOST) === true, TOML)).toEqual([]);
  });
});

describe("the check's own reading", () => {
  const placeholder = '[env.production]\nroutes = [{ pattern = "stats.example.app", custom_domain = true }]\n[[env.production.d1_databases]]\ndatabase_id = "00000000-0000-0000-0000-000000000000"\n';
  const filled = placeholder.replace("00000000-0000-0000-0000-000000000000", "1b2c3d4e-0000-4000-8000-123456789abc");

  it("reads both values of the constant", () => {
    expect(liveIn("export const STATS_SERVER_LIVE = true;")).toBe(true);
    expect(liveIn("export const STATS_SERVER_LIVE = false;")).toBe(false);
    expect(liveIn("export const STATS_SERVER_LIVE = Boolean(1);")).toBeNull();
  });

  it("fails when the constant is true and the production database id is a placeholder or the route is missing", () => {
    expect(liveProblems(true, placeholder).length).toBeGreaterThan(0);
    expect(liveProblems(true, filled.replace(/routes = .*\n/, ""))).toHaveLength(1);
  });

  it("passes when the constant is false whatever the file holds, and when it is true with the ids filled", () => {
    expect(liveProblems(false, placeholder)).toEqual([]);
    expect(liveProblems(true, filled)).toEqual([]);
  });

  it("fails when the constant is true and production holds the test target's database id", () => {
    const toml = `[[d1_databases]]\ndatabase_id = "1b2c3d4e-0000-4000-8000-123456789abc"\n${filled}`;
    expect(liveProblems(true, toml).length).toBeGreaterThan(0);
  });
});
