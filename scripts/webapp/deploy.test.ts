// What `pnpm webapp deploy` reads and builds (wrangler.ts): the bucket of each target in the real wrangler.toml, the Wrangler commands and the address in Wrangler's output.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { standIn } from "./stand-in-audio.ts";
import { deployConfig, fanMadeAbsent, fanMadeHashes, fanMadeMissing, fanMadeShort, FAN_MADE_BUCKETS, languageHashes, languageMissing, languageSpotKeys, LANGUAGE_BUCKETS } from "./deploy-config.ts";
import { bucketOf, deployArgs, deployedUrl, existsArgs, putArgs, wranglerCommand } from "./wrangler.ts";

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

  it("binds no fan-made bucket: Cloudflare refuses a deploy bound to a bucket that does not exist, so the deploy adds it", () => {
    for (const target of ["test", "production"] as const) expect(bucketOf(TOML, target, "FAN_MADE")).toBeNull();
    expect(TOML).not.toMatch(/binding\s*=\s*"FAN_MADE"/);
  });

  it("names a fan-made bucket for each target, other than the big files' and the other target's", () => {
    expect(FAN_MADE_BUCKETS).toEqual({ test: "ringsplayer-fan-made-test", production: "ringsplayer-fan-made" });
    for (const target of ["test", "production"] as const) expect(FAN_MADE_BUCKETS[target]).not.toBe(bucketOf(TOML, target));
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
  it("runs the one release package.json pins, exact, through pnpm exec", () => {
    const manifest = JSON.parse(readFileSync(path.join(import.meta.dirname, "..", "..", "package.json"), "utf8")) as { devDependencies: Record<string, string> };
    expect(manifest.devDependencies["wrangler"]).toMatch(/^\d+\.\d+\.\d+$/);
    expect(wranglerCommand(["deploy"])).toEqual(["exec", "wrangler", "deploy"]);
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

describe("the fan-made bucket's binding", () => {
  const folder = (origin: string | undefined, names: string[]) => ({ folder: "fan-made/", files: Object.fromEntries(names.map((name) => [name, 1])), ...(origin ? { origin } : {}) });
  const list = (...pictures: unknown[]) => ({ version: 1, kinds: { pictures: [{ folder: "scans/", files: { "a.jpg": 1 } }, ...pictures], music: [], booklets: [] } });

  it("reads the fan-made pictures a build lists: those of a folder with an origin", () => {
    expect(fanMadeHashes(list())).toEqual([]);
    expect(fanMadeHashes(list(folder("alep", ["h1", "h2"]), folder(undefined, ["x"])))).toEqual(["h1", "h2"]);
    for (const bad of [null, {}, { kinds: {} }, { kinds: { pictures: "x" } }, { kinds: { pictures: [null, { origin: "alep" }] } }]) expect(fanMadeHashes(bad)).toEqual([]);
  });

  it("leaves the configuration as it is while the build lists no fan-made picture", () => {
    for (const target of ["test", "production"] as const) expect(deployConfig(TOML, target, [])).toBe(TOML);
  });

  it("adds the target's binding when the build lists one, to the table of its own target and nothing else", () => {
    const test = deployConfig(TOML, "test", ["h1"]);
    const production = deployConfig(TOML, "production", ["h1"]);
    expect(bucketOf(test, "test", "FAN_MADE")).toBe("ringsplayer-fan-made-test");
    expect(bucketOf(test, "production", "FAN_MADE")).toBeNull();
    expect(bucketOf(production, "production", "FAN_MADE")).toBe("ringsplayer-fan-made");
    expect(bucketOf(production, "test", "FAN_MADE")).toBeNull();
    for (const config of [test, production]) for (const target of ["test", "production"] as const) expect(bucketOf(config, target)).toBe(bucketOf(TOML, target));
  });

  it("passes the configuration file to a deploy that needs it, before the environment", () => {
    expect(deployArgs("production", false, "wrangler.deploy.toml")).toEqual(["deploy", "--config", "wrangler.deploy.toml", "--env", "production"]);
    expect(deployArgs("test", true, "c.toml")).toEqual(["deploy", "--config", "c.toml", "--dry-run"]);
  });

  it("says what to do when the bucket lacks a picture the build lists", () => {
    expect(fanMadeMissing("test", "h1")).toMatch(/ringsplayer-fan-made-test has no object h1.*create the bucket.*pnpm webapp fan-made push --target test/);
  });

  it("finds every listed picture the bucket lacks, not the first alone, each once", () => {
    expect(fanMadeAbsent(["a", "b", "c", "b", "d"], new Set(["a", "c"]))).toEqual(["b", "d"]);
    expect(fanMadeAbsent(["a"], new Set(["a"]))).toEqual([]);
    expect(fanMadeShort("production", ["b", "d"])).toMatch(/ringsplayer-fan-made lacks: 2 files, the first b.*pnpm webapp fan-made push --target production/);
  });
});

describe("the language bucket's binding", () => {
  it("names a bucket for each target, apart from the fan-made and big files' ones", () => {
    expect(LANGUAGE_BUCKETS).toEqual({ test: "ringsplayer-language-test", production: "ringsplayer-language" });
    for (const target of ["test", "production"] as const) {
      expect(bucketOf(TOML, target, "LANGUAGE_PICTURES")).toBeNull();
      expect([FAN_MADE_BUCKETS[target], bucketOf(TOML, target)]).not.toContain(LANGUAGE_BUCKETS[target]);
    }
  });

  it("reads the files a build lists for each language, and nothing from anything else", () => {
    expect(languageHashes({ es: ["a", "b"], de: [] })).toEqual({ es: ["a", "b"], de: [] });
    expect(languageHashes({ es: ["a", 1], de: "x" })).toEqual({ es: ["a"], de: [] });
    for (const bad of [null, [], "x", {}]) expect(languageHashes(bad)).toEqual({ es: [], de: [] });
    expect(languageSpotKeys({ es: [], de: [] })).toEqual([]);
    expect(languageSpotKeys({ es: ["a", "b"], de: ["c"] })).toEqual(["es/a", "de/c"]);
    expect(languageSpotKeys({ es: [], de: ["c"] })).toEqual(["de/c"]);
  });

  it("adds the binding only while the build lists a language picture, and leaves the fan-made one as it was", () => {
    for (const target of ["test", "production"] as const) {
      expect(deployConfig(TOML, target, [], false)).toBe(TOML);
      expect(deployConfig(TOML, target, ["h1"])).toBe(deployConfig(TOML, target, ["h1"], false));
    }
    const production = deployConfig(TOML, "production", [], true);
    expect(bucketOf(production, "production", "LANGUAGE_PICTURES")).toBe("ringsplayer-language");
    expect(bucketOf(production, "test", "LANGUAGE_PICTURES")).toBeNull();
    expect(bucketOf(production, "production", "FAN_MADE")).toBeNull();
    const both = deployConfig(TOML, "test", ["h1"], true);
    expect(bucketOf(both, "test", "FAN_MADE")).toBe("ringsplayer-fan-made-test");
    expect(bucketOf(both, "test", "LANGUAGE_PICTURES")).toBe("ringsplayer-language-test");
    for (const config of [production, both]) for (const target of ["test", "production"] as const) expect(bucketOf(config, target)).toBe(bucketOf(TOML, target));
  });

  it("says what to do when the bucket lacks a picture the build lists", () => {
    expect(languageMissing("production", "es/h1")).toMatch(/ringsplayer-language has no object es\/h1.*create the bucket.*pnpm webapp language push --target production/);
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
