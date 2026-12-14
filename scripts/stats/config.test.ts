// What `pnpm stats deploy` and `pnpm stats counts` read from the real stats/wrangler.toml, and the counters' text.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { targetPart } from "../accounts/config.ts";
import { deployArgs } from "../webapp/wrangler.ts";
import { answersAsServer, COUNTS_SQL, countsArgs, countsTable, migrateArgs, productionHost, unfilled } from "./config.ts";

const TOML = readFileSync(path.join(import.meta.dirname, "..", "..", "stats", "wrangler.toml"), "utf8");
const bound = (part: string, key: string): string[] => [...part.matchAll(new RegExp(`^\\s*${key}\\s*=\\s*"([^"]*)"`, "gm"))].map((match) => match[1] ?? "");

describe("stats/wrangler.toml", () => {
  it("gives each target its own database, binds nothing else and keeps no request log", () => {
    for (const target of ["test", "production"] as const) {
      const part = targetPart(TOML, target);
      expect(bound(part, "database_name"), target).toHaveLength(1);
      expect(bound(part, "binding"), target).toEqual(["DB"]);
      expect(part, target).toMatch(/observability\]\nenabled = false/);
      expect(part, target).toMatch(/crons = \["\d+ \d+ \* \* \*"\]/);
    }
    expect(bound(targetPart(TOML, "test"), "database_name")).not.toEqual(bound(targetPart(TOML, "production"), "database_name"));
    expect(TOML).not.toMatch(/\[\[(env\.production\.)?(r2_buckets|kv_namespaces|services)\]\]/);
  });

  it("serves the production target at stats.ringsplayer.app", () => {
    expect(productionHost(TOML)).toBe("stats.ringsplayer.app");
    expect(targetPart(TOML, "production")).toContain("custom_domain = true");
  });

  it("names the rate rule for the owner to set, since the Worker keeps no address", () => {
    expect(TOML).toMatch(/Rate limiting/);
    expect(TOML).toContain("/report");
    expect(TOML).toContain("/signal");
  });

  it("holds a placeholder database id until the owner fills it, and the deploy refuses it", () => {
    expect(unfilled(TOML.replace(/database_id = "[^"]*"/g, 'database_id = "00000000-0000-0000-0000-000000000000"'), "production")).toHaveLength(1);
    expect(unfilled(TOML.replace(/database_id = "[^"]*"/g, 'database_id = "11111111-2222-4333-8444-555555555555"'), "production")).toEqual([]);
  });
});

describe("the commands", () => {
  it("applies the migrations to the target's database and deploys its environment", () => {
    expect(migrateArgs("test")).toEqual(["d1", "migrations", "apply", "DB", "--remote"]);
    expect(migrateArgs("production")).toContain("production");
    expect(deployArgs("production", true)).toEqual(["deploy", "--env", "production", "--dry-run"]);
  });

  it("reads the counters from the target's database only", () => {
    expect(countsArgs("test")).toEqual(["d1", "execute", "DB", "--remote", "--command", COUNTS_SQL, "--json"]);
    expect(countsArgs("production")).toContain("production");
    expect(COUNTS_SQL).toMatch(/^SELECT .* FROM signals /);
  });

  it("takes a 200 or a not-ready 503 for the server and nothing else", () => {
    expect([200, 503, 404, 522, 401].filter(answersAsServer)).toEqual([200, 503]);
  });
});

describe("countsTable", () => {
  const answer = JSON.stringify([
    {
      results: [
        { period: "day", slot: "2026-12-14", app: "web", n: 3 },
        { period: "day", slot: "2026-12-14", app: "phone", n: 5 },
        { period: "day", slot: "2026-12-13", app: "web", n: 1 },
        { period: "ever", slot: "ever", app: "web", n: 9 },
      ],
      success: true,
    },
  ]);

  it("lists each period's newest slots with the total and the kinds of app", () => {
    const text = countsTable(`some banner\n${answer}`);
    expect(text).toContain("2026-12-14  8  (web 3, phone 5)");
    expect(text.indexOf("2026-12-14")).toBeLessThan(text.indexOf("2026-12-13"));
    expect(text).toContain("ever\n  ever  9  (web 9)");
    expect(text).toMatch(/weeks\n {2}none/);
  });
});
