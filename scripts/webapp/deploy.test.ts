// What `pnpm webapp deploy` reads and builds (wrangler.ts): the bucket of each target in the real wrangler.toml, the Wrangler commands and the address in Wrangler's output.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { standIn } from "./stand-in-audio.ts";
import { bucketOf, deployArgs, deployedUrl, existsArgs, putArgs, WRANGLER_VERSION, wranglerCommand } from "./wrangler.ts";

const TOML = readFileSync(path.join(import.meta.dirname, "..", "..", "webapp", "wrangler.toml"), "utf8");

describe("the buckets in wrangler.toml", () => {
  it("names one for the test site and another for production, so a test never touches the permanent site's files", () => {
    const test = bucketOf(TOML, "test");
    const production = bucketOf(TOML, "production");
    expect(test).toMatch(/^[a-z0-9-]{3,63}$/);
    expect(production).toMatch(/^[a-z0-9-]{3,63}$/);
    expect(test).not.toBe(production);
  });

  it("keeps both apart from the asset mirror, which stays private and holds the build's sources", () => {
    for (const target of ["test", "production"] as const) expect(bucketOf(TOML, target)).not.toMatch(/mirror/);
  });

  it("names a fan-made bucket for each target, other than the big files' and the other target's", () => {
    const test = bucketOf(TOML, "test", "FAN_MADE");
    const production = bucketOf(TOML, "production", "FAN_MADE");
    expect([test, production]).toEqual(["ringsplayer-fan-made-test", "ringsplayer-fan-made"]);
    for (const target of ["test", "production"] as const) expect(bucketOf(TOML, target, "FAN_MADE")).not.toBe(bucketOf(TOML, target));
  });

  it("reads the table of its own target and only a BIG_FILES binding", () => {
    const toml = [
      "[[r2_buckets]]", 'binding = "BIG_FILES"', 'bucket_name = "t"', "",
      "[env.production]", 'name = "x"', "",
      "[[env.production.r2_buckets]]", 'binding = "BIG_FILES"', 'bucket_name = "p"  # the real one', "",
      "[[env.production.r2_buckets]]", 'binding = "OTHER"', 'bucket_name = "o"',
    ].join("\n");
    expect(bucketOf(toml, "test")).toBe("t");
    // Each binding's own table, whichever comes first: the last table does not hide the earlier one.
    expect(bucketOf(toml, "production")).toBe("p");
    expect(bucketOf(toml, "production", "OTHER")).toBe("o");
    expect(bucketOf(toml, "test", "OTHER")).toBeNull();
    expect(bucketOf(toml.replace('binding = "BIG_FILES"\nbucket_name = "p"', 'binding = "X"\nbucket_name = "p"'), "production")).toBeNull();
    expect(bucketOf("[assets]\ndirectory = \"x\"\n", "test")).toBeNull();
  });
});

describe("the Wrangler commands", () => {
  it("runs one pinned release through pnpm dlx", () => {
    expect(WRANGLER_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
    expect(wranglerCommand(["deploy"])).toEqual(["dlx", `wrangler@${WRANGLER_VERSION}`, "deploy"]);
  });

  it("stores and finds an object under bucket/key, in the remote bucket", () => {
    expect(existsArgs("b", "k")).toEqual(["r2", "object", "get", "b/k", "--remote", "--pipe"]);
    expect(putArgs("b", "k", "/f.pdf", "application/pdf")).toEqual(["r2", "object", "put", "b/k", "--file", "/f.pdf", "--content-type", "application/pdf", "--remote"]);
  });

  it("deploys the test site with no environment and production with --env production, a dry run with --dry-run", () => {
    expect(deployArgs("test", false)).toEqual(["deploy"]);
    expect(deployArgs("production", false)).toEqual(["deploy", "--env", "production"]);
    expect(deployArgs("production", true)).toEqual(["deploy", "--env", "production", "--dry-run"]);
  });
});

describe("the address in Wrangler's output", () => {
  it("takes the workers.dev name of the last deploy event", () => {
    const output = [
      JSON.stringify({ type: "wrangler-session", version: 1 }),
      JSON.stringify({ type: "deploy", version: 1, targets: ["https://old.sub.workers.dev"] }),
      JSON.stringify({ type: "deploy", version: 1, targets: ["https://middle-earth-player.sub.workers.dev"] }),
    ].join("\n");
    expect(deployedUrl(output)).toBe("https://middle-earth-player.sub.workers.dev");
  });

  it("drops a note after the address and adds the scheme", () => {
    expect(deployedUrl(JSON.stringify({ type: "deploy", targets: ["ringsplayer.app (custom domain)"] }))).toBe("https://ringsplayer.app");
    expect(deployedUrl(JSON.stringify({ type: "deploy", targets: ["ringsplayer.app (custom domain)", "https://w.sub.workers.dev"] }))).toBe("https://w.sub.workers.dev");
  });

  it("finds none in an output with no deploy event", () => {
    expect(deployedUrl("")).toBeNull();
    expect(deployedUrl("not json\n{}")).toBeNull();
  });
});

describe("an export with stand-in audio", () => {
  it("is refused before anything is stored or deployed, a dry run included", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "deploy-stand-in-"));
    try {
      mkdirSync(path.join(dir, "assets", "music"), { recursive: true });
      writeFileSync(path.join(dir, "assets", "music", "loop.abc.m4a"), standIn(Buffer.from("tone"), "loop"));
      const run = spawnSync(process.execPath, [path.join(import.meta.dirname, "deploy.ts"), "--target", "test", "--dry-run", "--dir", dir], { encoding: "utf8", env: { ...process.env, LOG_LEVEL: "info" } });
      expect(run.status).toBe(1);
      expect(run.stderr).toContain("stand-ins made for a check (assets/music/loop.abc.m4a)");
      expect(run.stderr).not.toContain("wrangler ");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
