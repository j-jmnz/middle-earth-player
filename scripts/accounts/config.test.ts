// What `pnpm accounts deploy` reads from the real accounts/wrangler.toml.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { deployArgs } from "../webapp/wrangler.ts";
import { answersAsServer, copiedFromTest, migrateArgs, missingSecrets, productionHost, targetPart, unfilled, withoutStatsBinding } from "./config.ts";

const TOML = readFileSync(path.join(import.meta.dirname, "..", "..", "accounts", "wrangler.toml"), "utf8");
const bound = (part: string, key: string): string[] => [...part.matchAll(new RegExp(`^${key}\\s*=\\s*"([^"]*)"`, "gm"))].map((match) => match[1] ?? "");

// The file as it stands before the owner fills it: every database id, OAuth app id and the test web origin a placeholder. The tests of the placeholder rules read this, so they hold
// whether the real file is filled or not.
const UNFILLED = (["test", "production"] as const)
  .map((target) =>
    targetPart(TOML, target)
      .replace(/^(database_id\s*=\s*)"[^"]*"/gm, '$1"00000000-0000-0000-0000-000000000000"')
      .replace(/^(GOOGLE_CLIENT_ID\s*=\s*)"[^"]*"/gm, `$1"set-the-${target}-google-client-id"`)
      .replace(/^(DISCORD_CLIENT_ID\s*=\s*)"[^"]*"/gm, `$1"set-the-${target}-discord-application-id"`)
      .replace(/^(WEB_ORIGIN\s*=\s*)"https:\/\/[^".]+\.[^".]+\.workers\.dev"/gm, '$1"https://middle-earth-player.example.workers.dev"'),
  )
  .join("");

describe("accounts/wrangler.toml", () => {
  it("gives each target its own database and bucket, so a test never touches the permanent server's", () => {
    const test = targetPart(TOML, "test");
    const production = targetPart(TOML, "production");
    expect(bound(test, "database_name")).toHaveLength(1);
    expect(bound(production, "database_name")).toHaveLength(1);
    expect(bound(test, "database_name")).not.toEqual(bound(production, "database_name"));
    expect(bound(test, "bucket_name")).not.toEqual(bound(production, "bucket_name"));
    for (const part of [test, production]) {
      expect(part).toMatch(/binding = "DB"/);
      expect(part).toMatch(/binding = "SAVES"/);
    }
  });

  it("serves production at account.ringsplayer.app, with request logs off in both targets", () => {
    expect(targetPart(TOML, "production")).toContain('pattern = "account.ringsplayer.app"');
    expect(targetPart(TOML, "test")).toMatch(/\[observability\]\s*\nenabled = false/);
    expect(targetPart(TOML, "production")).toMatch(/\[env\.production\.observability\]\s*\nenabled = false/);
  });

  it("holds no secret value: the secrets are named in a comment and set with wrangler secret put", () => {
    expect(TOML).not.toMatch(/^\s*(GOOGLE_CLIENT_SECRET|DISCORD_CLIENT_SECRET|GRANT_KEY)\s*=/m);
    for (const name of ["GOOGLE_CLIENT_SECRET", "DISCORD_CLIENT_SECRET", "GRANT_KEY"]) expect(TOML).toContain(name);
  });

  it("lists what the user has not filled in yet, for each target", () => {
    expect(unfilled(UNFILLED, "test")).toEqual(expect.arrayContaining(["GOOGLE_CLIENT_ID", "DISCORD_CLIENT_ID", "WEB_ORIGIN"]));
    expect(unfilled(UNFILLED, "production")).toEqual(expect.arrayContaining(["GOOGLE_CLIENT_ID", "DISCORD_CLIENT_ID"]));
    expect(unfilled(UNFILLED, "production")).not.toContain("WEB_ORIGIN");
    const filled = UNFILLED.replace(/00000000-0000-0000-0000-000000000000/g, "a1b2c3").replace(/"set-the-[a-z-]+"/g, '"real"').replace(/\.example\.workers\.dev/, ".workers.dev");
    expect(unfilled(filled, "test")).toEqual([]);
    expect(unfilled(filled, "production")).toEqual([]);
  });
});

describe("the commands", () => {
  it("applies the migrations through the DB binding, remotely, and production with --env production", () => {
    expect(migrateArgs("test")).toEqual(["d1", "migrations", "apply", "DB", "--remote"]);
    expect(migrateArgs("production")).toEqual(["d1", "migrations", "apply", "DB", "--remote", "--env", "production"]);
    expect(deployArgs("production", true)).toEqual(["deploy", "--env", "production", "--dry-run"]);
  });
});

describe("production never takes a test id", () => {
  const FILLED = UNFILLED.replace(/00000000-0000-0000-0000-000000000000/g, "a1b2c3");

  it("lists nothing for the real file, whose two targets hold their own names", () => {
    expect(copiedFromTest(TOML)).toEqual([]);
    expect(copiedFromTest(FILLED.replace("a1b2c3", "d4e5f6"))).toEqual([]);
  });

  it("names a database id, a bucket or an OAuth app that production shares with the test target", () => {
    const [test, production] = [targetPart(FILLED, "test"), targetPart(FILLED, "production")];
    expect(copiedFromTest(test + production)).toEqual(expect.arrayContaining([expect.stringContaining("database_id")]));
    const sameBucket = production.replace("ringsplayer-saves\"", "ringsplayer-saves-test\"").replace("a1b2c3", "d4e5f6");
    expect(copiedFromTest(test + sameBucket)).toEqual([expect.stringContaining("bucket_name")]);
    const sameApp = production.replace("set-the-production-google-client-id", "set-the-test-google-client-id");
    expect(copiedFromTest(test + sameApp)).toEqual(expect.arrayContaining([expect.stringContaining("GOOGLE_CLIENT_ID")]));
  });
});

describe("the check after a production deploy", () => {
  it("reads the production host from the route", () => {
    expect(productionHost(TOML)).toBe("account.ringsplayer.app");
  });

  it("names the Worker secrets that Wrangler's list lacks", () => {
    expect(missingSecrets('[{"name":"GRANT_KEY","type":"secret_text"}]')).toEqual(["GOOGLE_CLIENT_SECRET", "DISCORD_CLIENT_SECRET"]);
    expect(missingSecrets('[{"name":"GOOGLE_CLIENT_SECRET"},{"name":"DISCORD_CLIENT_SECRET"},{"name":"GRANT_KEY"}]')).toEqual([]);
    expect(missingSecrets("[]")).toHaveLength(3);
  });

  it("takes a 401 with no token as the server, and nothing else", () => {
    expect(answersAsServer(401)).toBe(true);
    for (const status of [0, 200, 404, 503, 522]) expect(answersAsServer(status)).toBe(false);
  });
});

describe("the account server without the stats Worker", () => {
  const stats = (toml: string, binding: string): number => [...toml.matchAll(new RegExp(`binding = "${binding}"`, "g"))].length;

  it("drops the STATS binding of the target asked and keeps every other table", () => {
    const test = withoutStatsBinding(TOML, "test");
    expect(stats(test, "STATS")).toBe(1);
    expect(test).not.toContain('service = "middle-earth-stats"');
    expect(test).toContain('service = "ringsplayer-stats"');
    const production = withoutStatsBinding(TOML, "production");
    expect(stats(production, "STATS")).toBe(1);
    expect(production).not.toContain('service = "ringsplayer-stats"');
    expect(production).toContain('service = "middle-earth-stats"');
    expect(stats(production, "BOT")).toBe(1);
    expect(production).toContain("[env.production.observability]");
    expect(stats(withoutStatsBinding(withoutStatsBinding(TOML, "test"), "production"), "STATS")).toBe(0);
  });

  it("leaves a file with no such binding as it is", () => {
    expect(withoutStatsBinding("name = \"a\"\n", "production")).toBe("name = \"a\"\n");
  });
});
