// What `pnpm accounts deploy` reads from the real accounts/wrangler.toml.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { deployArgs } from "../webapp/wrangler.ts";
import { migrateArgs, targetPart, unfilled } from "./config.ts";

const TOML = readFileSync(path.join(import.meta.dirname, "..", "..", "accounts", "wrangler.toml"), "utf8");
const bound = (part: string, key: string): string[] => [...part.matchAll(new RegExp(`^${key}\\s*=\\s*"([^"]*)"`, "gm"))].map((match) => match[1] ?? "");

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
    expect(unfilled(TOML, "test")).toEqual(expect.arrayContaining(["GOOGLE_CLIENT_ID", "DISCORD_CLIENT_ID", "WEB_ORIGIN"]));
    expect(unfilled(TOML, "production")).toEqual(expect.arrayContaining(["GOOGLE_CLIENT_ID", "DISCORD_CLIENT_ID"]));
    expect(unfilled(TOML, "production")).not.toContain("WEB_ORIGIN");
    const filled = TOML.replace(/00000000-0000-0000-0000-000000000000/g, "a1b2c3").replace(/"set-the-[a-z-]+"/g, '"real"').replace(/\.example\.workers\.dev/, ".workers.dev");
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
