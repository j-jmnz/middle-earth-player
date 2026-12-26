import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GAME_FILES, isGameFile } from "./test-game-files.ts";
import { GreenStampReporter } from "./test-green-reporter.ts";
import { computeInputHash, INSTALLED_LOCK } from "./test-green-inputs.ts";
import { nextStamp, plannedSkip, readStamp, skipLine, skippedGames, skipVerdict, STAMP_FILE, writeStamp, type RunFacts } from "./test-green.ts";

// The skip of the game files (scripts/tools/test-green.ts): the hash, the decision, the stamp and the reporter's rule. No game is played.

const PLAIN: RunFacts = { env: {}, argv: ["node", "/repo/node_modules/vitest/vitest.mjs", "run"] };
const withArgs = (...args: string[]): RunFacts => ({ ...PLAIN, argv: [...PLAIN.argv, ...args] });
const GAME = "src/campaign/fixtures.test.ts";

describe("which files are game files", () => {
  it("names the goldens, the smokes, the fixtures and the Nightmare games, and no other test", () => {
    for (const file of ["src/campaign/scenarios/the-oath/golden.test.ts", "src/campaign/starter/golden.test.ts", "scripts/card-smoke/suite-3.test.ts", "scripts/card-smoke/encounter-sweep-1.test.ts", GAME, "src/campaign/fixtures-standalone-8.test.ts", "src/campaign/nightmare-games.test.ts", "src/campaign/nightmare-games-2.test.ts"]) expect(isGameFile(file), file).toBe(true);
    for (const file of ["src/campaign/full-game.test.ts", "scripts/card-smoke/encounter.test.ts", "scripts/card-smoke/invariants.test.ts", "src/campaign/scenarios/the-oath/campaign.test.ts", "src/rules/engine/reduce.test.ts"]) expect(isGameFile(file), file).toBe(false);
    expect(GAME_FILES.length).toBeGreaterThan(5);
  });
});

describe("the decision to skip", () => {
  it("allows a plain run, with or without a shard, a reporter or silence", () => {
    expect(skipVerdict(PLAIN)).toEqual({ skip: true });
    expect(skipVerdict(withArgs("--shard=3/8"))).toEqual({ skip: true });
    expect(skipVerdict(withArgs("--reporter=dot", "--silent"))).toEqual({ skip: true });
    expect(skipVerdict({ env: { VITEST_FAST: "1" }, argv: PLAIN.argv })).toEqual({ skip: true });
  });

  it.each([
    ["--all-games", { env: { TEST_ALL_GAMES: "1" }, argv: PLAIN.argv }],
    ["a file filter", withArgs("src/campaign/fixtures.test.ts")],
    ["-t", withArgs("-t", "a name")],
    ["--testNamePattern", withArgs("--testNamePattern=a name")],
    ["-t with the name joined", withArgs("-ta")],
    ["--changed", withArgs("--changed")],
    ["--watch", withArgs("--watch")],
    ["-u", withArgs("-u")],
    ["a flag's value after a space", withArgs("--reporter", "dot")],
    ["an unknown flag", withArgs("--dir=src")],
    ["watch mode (no `run`)", { env: {}, argv: ["node", "/repo/node_modules/vitest/vitest.mjs"] }],
    ["vitest list", { env: {}, argv: ["node", "/repo/node_modules/vitest/vitest.mjs", "list"] }],
    ["vitest related", { env: {}, argv: ["node", "/repo/node_modules/vitest/vitest.mjs", "related", "--run", "x.ts"] }],
    ["a process that is not vitest", { env: {}, argv: ["node", "/repo/script.ts", "run"] }],
    ["CI", { env: { CI: "true" }, argv: PLAIN.argv }],
    ["CI that asked for everything", { env: { CI: "true", TEST_ALL_GAMES: "1" }, argv: PLAIN.argv }],
  ] as const)("plays everything for %s", (_name, facts) => {
    expect(skipVerdict(facts).skip).toBe(false);
  });

  it("ignores TEST_ALL_GAMES set to 0 or empty, and CI set to 0 or empty", () => {
    expect(skipVerdict({ env: { CI: "" }, argv: PLAIN.argv })).toEqual({ skip: true });
    expect(skipVerdict({ env: { CI: "false" }, argv: PLAIN.argv })).toEqual({ skip: true });
    expect(skipVerdict({ env: { TEST_ALL_GAMES: "0" }, argv: PLAIN.argv })).toEqual({ skip: true });
    expect(skipVerdict({ env: { TEST_ALL_GAMES: "" }, argv: PLAIN.argv })).toEqual({ skip: true });
  });

  it("skips the stamp's game files under the same hash only", () => {
    const stamp = { hash: "h1", files: ["src/campaign/fixtures.test.ts", "src/rules/engine/reduce.test.ts", "scripts/card-smoke/suite-1.test.ts"], failed: [] };
    expect(skippedGames(stamp, "h1")).toEqual(["scripts/card-smoke/suite-1.test.ts", GAME]);
    expect(skippedGames(stamp, "h2")).toEqual([]);
    expect(skippedGames(stamp, null)).toEqual([]);
    expect(skippedGames(null, "h1")).toEqual([]);
  });

  it("prints one line with the count, and nothing when nothing is skipped", () => {
    expect(skipLine(0)).toBeNull();
    expect(skipLine(12)).toMatch(/^test: skipped 12 game files .*unchanged since a green run.*pnpm test --all-games/);
  });
});

describe("the stamp", () => {
  it("adds the passed files under the same hash, drops the failed ones and starts a new list for another hash", () => {
    const old = { hash: "h1", files: [GAME, "scripts/card-smoke/suite-1.test.ts"], failed: [] };
    expect(nextStamp(old, "h1", ["scripts/card-smoke/suite-2.test.ts"], [GAME]).files).toEqual(["scripts/card-smoke/suite-1.test.ts", "scripts/card-smoke/suite-2.test.ts"]);
    expect(nextStamp(old, "h2", ["scripts/card-smoke/suite-2.test.ts"], [])).toEqual({ hash: "h2", files: ["scripts/card-smoke/suite-2.test.ts"], failed: [] });
    expect(nextStamp(null, "h1", ["src/rules/engine/reduce.test.ts"], [])).toEqual({ hash: "h1", files: [], failed: [] });
  });

  it("names a file that failed until it passes under the same hash", () => {
    const failed = nextStamp(null, "h1", [], [GAME]);
    expect(failed).toEqual({ hash: "h1", files: [], failed: [GAME] });
    expect(nextStamp(failed, "h1", ["scripts/card-smoke/suite-1.test.ts"], []).failed).toEqual([GAME]);
    expect(nextStamp(failed, "h1", [GAME], [])).toEqual({ hash: "h1", files: [GAME], failed: [] });
    expect(nextStamp(failed, "h2", [], []).failed).toEqual([]);
  });
});

let dir: string;

function git(...args: string[]): void {
  execFileSync("git", args, { cwd: dir, stdio: "ignore" });
}
function put(file: string, content: string): void {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  fs.writeFileSync(path.join(dir, file), content);
}

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "test-green-"));
  git("init", "-q");
  git("config", "user.email", "t@example.com");
  git("config", "user.name", "t");
  put("data/a.json", "1");
  put("src/rules/b.ts", "2");
  put("src/screens/c.ts", "3");
  put(".gitignore", "node_modules\n");
  put("notes/d.txt", "4");
  put(INSTALLED_LOCK, "lock 1");
  git("add", "-A");
  git("commit", "-q", "-m", "x");
});

afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

describe("the input hash", () => {
  const ROOTS = ["data", "src/rules"];
  const hash = () => computeInputHash(dir, ROOTS);

  it("is the same for the same tree, and the same for a clean tree and a tree changed and put back", () => {
    const clean = hash();
    expect(clean).toMatch(/^[0-9a-f]{64}$/);
    expect(hash()).toBe(clean);
    put("data/a.json", "changed");
    expect(hash()).not.toBe(clean);
    put("data/a.json", "1");
    expect(hash()).toBe(clean);
  });

  it("changes with a changed, an added, a staged, a renamed or a deleted file under a root", () => {
    const clean = hash();
    put("src/rules/b.ts", "other");
    const changed = hash();
    expect(changed).not.toBe(clean);
    git("add", "-A");
    expect(hash()).toBe(changed);
    git("commit", "-q", "-m", "y");
    expect(hash()).toBe(changed);
    put("data/new/e.json", "5");
    const added = hash();
    expect(added).not.toBe(changed);
    git("mv", "data/a.json", "data/z.json");
    expect(hash()).not.toBe(added);
    fs.rmSync(path.join(dir, "data/z.json"));
    git("rm", "-q", "--cached", "data/z.json");
    const deleted = hash();
    fs.rmSync(path.join(dir, "data/new"), { recursive: true });
    expect(hash()).not.toBe(deleted);
  });

  it("changes when a tracked file is deleted from the working tree", () => {
    const clean = hash();
    fs.rmSync(path.join(dir, "src/rules/b.ts"));
    expect(hash()).not.toBe(clean);
  });

  it("does not change with a file outside the roots, tracked or not, or with an ignored file under one", () => {
    const clean = hash();
    put("src/screens/c.ts", "changed");
    put("notes/new.txt", "new");
    fs.rmSync(path.join(dir, "notes/d.txt"));
    expect(hash()).toBe(clean);
    put(".gitignore", "data/ignored.json\n");
    put("data/ignored.json", "x");
    expect(hash()).toBe(clean);
  });

  it("changes with the lockfile pnpm installed from, and is null before an install (nothing is skipped then)", () => {
    const clean = hash();
    put(INSTALLED_LOCK, "lock 2");
    expect(hash()).not.toBe(clean);
    put(INSTALLED_LOCK, "lock 1");
    expect(hash()).toBe(clean);
    fs.rmSync(path.join(dir, INSTALLED_LOCK));
    expect(hash()).toBeNull();
  });

  it("depends on the roots it is given", () => {
    expect(computeInputHash(dir, ["data"])).not.toBe(computeInputHash(dir, ["data", "src/rules"]));
  });

  it("is null without git", () => {
    const bare = fs.mkdtempSync(path.join(os.tmpdir(), "test-green-bare-"));
    try {
      expect(computeInputHash(bare, ROOTS)).toBeNull();
    } finally {
      fs.rmSync(bare, { recursive: true, force: true });
    }
  });

  it("takes well under a second on this repository", () => {
    const root = path.resolve(import.meta.dirname, "..", "..");
    // The other workers of a run share the cores, so a slow pass is tried again, and the first one in time ends the test.
    let fastest = Infinity;
    for (let pass = 0; pass < 4 && fastest >= 2000; pass += 1) {
      const begin = performance.now();
      computeInputHash(root);
      fastest = Math.min(fastest, performance.now() - begin);
    }
    expect(fastest).toBeLessThan(2000);
  }, 30_000);
});

describe("the planned skip", () => {
  it("excludes the stamp's files and says so, only for a plain run under the hash of the tree", () => {
    const hash = computeInputHash(dir);
    if (hash === null) throw new Error("no hash");
    writeStamp(dir, { hash, files: [GAME], failed: [] });
    expect(readStamp(dir)).toEqual({ hash, files: [GAME], failed: [] });
    expect(plannedSkip(dir, PLAIN).files).toEqual([GAME]);
    expect(plannedSkip(dir, PLAIN).line).toContain("skipped 1 game files");
    expect(plannedSkip(dir, withArgs("-t", "x"))).toEqual({ files: [], line: null });
    writeStamp(dir, { hash: "stale", files: [GAME], failed: [] });
    expect(plannedSkip(dir, PLAIN)).toEqual({ files: [], line: null });
  });

  it("skips nothing in CI, even under a stamp of the same hash", () => {
    const hash = computeInputHash(dir);
    if (hash === null) throw new Error("no hash");
    writeStamp(dir, { hash, files: [GAME], failed: [] });
    expect(plannedSkip(dir, { env: { CI: "true" }, argv: PLAIN.argv })).toEqual({ files: [], line: null });
    expect(plannedSkip(dir, { env: {}, argv: PLAIN.argv }).files).toEqual([GAME]);
  });

  it("reads a missing or malformed stamp as none", () => {
    expect(readStamp(dir)).toBeNull();
    put(STAMP_FILE, "{not json");
    expect(readStamp(dir)).toBeNull();
    put(STAMP_FILE, JSON.stringify({ hash: 1, files: [] }));
    expect(readStamp(dir)).toBeNull();
  });
});

describe("the reporter's rule", () => {
  type Fake = { moduleId: string; state: () => string; children: { allTests: () => { result: () => { state: string } }[] } };
  const module = (file: string, state: string, tests: string[] = ["passed"]): Fake => ({ moduleId: path.join(dir, file), state: () => state, children: { allTests: () => tests.map((test) => ({ result: () => ({ state: test }) })) } });
  const run = (config: Record<string, unknown>, modules: Fake[], errors: unknown[] = [], reason = "passed") => {
    const reporter = new GreenStampReporter();
    reporter.onInit({ config: { root: dir, ...config } });
    reporter.onTestRunStart(modules);
    reporter.onTestRunEnd(modules, errors, reason);
  };
  const SUITE = "scripts/card-smoke/suite-1.test.ts";

  // The suite may itself run in CI, where the reporter writes nothing.
  beforeEach(() => {
    vi.stubEnv("CI", "");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("writes the game files that passed, and no other file", () => {
    run({}, [module(GAME, "passed", ["passed", "skipped"]), module(SUITE, "passed"), module("src/rules/engine/reduce.test.ts", "passed")]);
    expect(readStamp(dir)?.files).toEqual([SUITE, GAME]);
  });

  it("writes nothing for a failed file, a skipped file or a file with a failed test, and removes a failed file from the stamp", () => {
    run({}, [module(GAME, "passed")]);
    run({}, [module(GAME, "failed", ["failed"]), module(SUITE, "skipped", ["skipped"]), module("scripts/card-smoke/suite-2.test.ts", "passed", ["passed", "failed"])]);
    expect(readStamp(dir)?.files).toEqual([]);
  });

  it("writes nothing for a run that updates snapshots, with -u or with GOLDEN_ACCEPT_MOVE: the golden.json it wrote is not the one the next run reads", () => {
    run({ snapshotOptions: { updateSnapshot: "all" } }, [module(GAME, "passed")]);
    expect(readStamp(dir)).toBeNull();
    vi.stubEnv("GOLDEN_ACCEPT_MOVE", "1");
    run({ snapshotOptions: { updateSnapshot: "new" } }, [module(GAME, "passed")]);
    vi.stubEnv("GOLDEN_ACCEPT_MOVE", "");
    expect(readStamp(dir)).toBeNull();
    run({ snapshotOptions: { updateSnapshot: "new" } }, [module(GAME, "passed")]);
    expect(readStamp(dir)?.files).toEqual([GAME]);
  });

  it("writes nothing when an input changed during the run", () => {
    const reporter = new GreenStampReporter();
    reporter.onInit({ config: { root: dir } });
    reporter.onTestRunStart([module(GAME, "passed")]);
    put("data/cards/a.json", "edited while the games played");
    reporter.onTestRunEnd([module(GAME, "passed")], [], "passed");
    expect(readStamp(dir)).toBeNull();
  });

  it("writes no stamp in CI", () => {
    vi.stubEnv("CI", "true");
    run({}, [module(GAME, "passed")]);
    expect(readStamp(dir)).toBeNull();
  });

  it("writes nothing for a run with a test-name filter, in watch mode, with errors outside a test or when interrupted", () => {
    run({ testNamePattern: /a/ }, [module(GAME, "passed")]);
    run({ watch: true }, [module(GAME, "passed")]);
    run({}, [module(GAME, "passed")], [new Error("unhandled")]);
    run({}, [module(GAME, "passed")], [], "interrupted");
    expect(readStamp(dir)).toBeNull();
  });
});
