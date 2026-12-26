import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { GAME_FILES, isGameFile } from "../tools/test-game-files.ts";
import { closureOf, CODE, inRoots, READ_ROOTS } from "../tools/test-green-inputs.ts";

// Skipping a game file when its inputs did not change (scripts/tools/test-green.ts) is sound only if the hash holds everything a game file can read: the files its static imports
// reach (`closureOf`) and the folders read at run time (`READ_ROOTS`). This test fails, with the import chain, on an import the walk cannot follow or a file git ignores (no other
// checkout has it), and finds the files of the closure that read the disk at run time and holds them to the reviewed list below: a new reader, or a reader of a folder outside the
// roots, fails with the step to take.

const ROOT = path.resolve(import.meta.dirname, "..", "..");

function git(args: string[]): string {
  return execFileSync("git", args, { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

function chainOf(parent: Map<string, string | null>, file: string): string {
  const chain: string[] = [];
  for (let at: string | null | undefined = file; at; at = parent.get(at)) chain.push(at);
  return chain.reverse().join(" -> ");
}

const games = git(["ls-files", "-z"])
  .split("\0")
  .filter((file) => file !== "" && isGameFile(file));
const { parent, unresolved } = closureOf(ROOT, games);
const code = [...parent.keys()].filter((file) => CODE.test(file));
const sourceOf = (file: string): string => fs.readFileSync(path.join(ROOT, file), "utf8");

// What the files of the closure may read at run time. A file that reads with a path built from `import.meta.url` or a data folder argument lists each folder or file it reads;
// each must be inside READ_ROOTS, or be named in `notInputs` with the reason it cannot change what a game plays.
const READ_CALL = /\b(readFileSync|readdirSync|readFile|readdir|existsSync|statSync|lstatSync|openSync|createReadStream|new URL\(|import\.meta\.(url|dirname|filename|resolve)|process\.cwd\()/;
const GOLDENS = "src/campaign/scenarios/*/golden.json";
const GOLDEN_BESIDE = "the golden.json beside the test";
type Reader = { reads: string[]; notInputs?: string[] };
const READERS: Record<string, Reader> = {
  [GOLDEN_BESIDE]: { reads: [GOLDENS, "src/campaign/starter/golden"] },
  "scripts/build/catalog.ts": { reads: ["data/printed", "data/sources.json", "data/raw/ringsdb/packs.json", "data/campaigns/index.json", "src/catalog/version.ts"] },
  "scripts/build/catalog-version.ts": { reads: ["src/catalog/version.ts"] },
  "scripts/card-smoke/encounter.ts": { reads: ["data/scenarios"] },
  "scripts/card-smoke/run.ts": { reads: [] },
  "scripts/data/load-cards.ts": { reads: ["data/cards"] },
  "scripts/data/load-scenarios.ts": { reads: ["data/scenarios", "data/campaigns", "data/printed"] },
  "scripts/data/paths.ts": { reads: [] },
  "scripts/data/printed/ledger.ts": { reads: ["data/printed", "data/sources.json"], notInputs: [".cache/scans: `verifyScans` compares a cached scan with its pin and only reports a problem; no game file calls it"] },
  "scripts/log.ts": { reads: [] },
  "src/screens/images/policy.ts": { reads: [] },
  "test/harness/cause-check.ts": { reads: ["data/rules/entries.json"] },
  "test/harness/golden-moved.ts": { reads: [GOLDENS] },
  "test/harness/golden-state.ts": { reads: [GOLDENS] },
  "test/harness/golden-suite.ts": { reads: [GOLDENS] },
  "test/harness/reached.ts": { reads: [], notInputs: [".agent/unreached: written by the reader check for `pnpm test scenario`, never read by a game"] },
};

const isGoldenTest = (file: string): boolean => path.matchesGlob(file, "src/campaign/scenarios/*/golden.test.ts") || file === "src/campaign/starter/golden.test.ts";

describe("the inputs of the game files (scripts/tools/test-green.ts)", () => {
  it("finds the game files and resolves every import of their closure", () => {
    expect(games.length).toBeGreaterThan(100);
    expect(GAME_FILES.every((glob) => games.some((file) => path.matchesGlob(file, glob)))).toBe(true);
    expect(unresolved).toEqual([]);
  });

  it("reaches no file git ignores", () => {
    // Exit status 1 means no path is ignored.
    const check = spawnSync("git", ["check-ignore", "--stdin", "-z"], { cwd: ROOT, encoding: "utf8", input: `${[...parent.keys()].join("\0")}\0` });
    expect(check.status === 0 || check.status === 1).toBe(true);
    const ignored = check.stdout.split("\0").filter((file) => file !== "");
    expect(ignored.map((file) => `${chainOf(parent, file)}: ${file} is ignored by git, so a checkout can differ from the one CI played`)).toEqual([]);
  });

  it("reaches no component and no other test, so a change to one leaves the games alone", () => {
    expect(code.filter((file) => file.endsWith(".tsx") || (file.endsWith(".test.ts") && !isGameFile(file))).map((file) => chainOf(parent, file))).toEqual([]);
  });

  it("holds every path READ_ROOTS names to an existing one", () => {
    expect(READ_ROOTS.filter((root) => fs.globSync(root, { cwd: ROOT }).length === 0)).toEqual([]);
  });

  it("holds every run-time read of the closure to a folder inside READ_ROOTS", () => {
    const readers = new Map<string, string>();
    for (const file of code) if (READ_CALL.test(sourceOf(file))) readers.set(isGoldenTest(file) ? GOLDEN_BESIDE : file, file);
    const unreviewed = [...readers].filter(([key]) => !(key in READERS)).map(([, file]) => `${chainOf(parent, file)} reads the disk at run time: add the folders it reads to READ_ROOTS (scripts/tools/test-green-inputs.ts) and list the file in READERS`);
    expect(unreviewed).toEqual([]);
    const stale = Object.keys(READERS).filter((key) => !readers.has(key));
    expect(stale.map((key) => `${key} no longer reads the disk or leaves the closure: delete it from READERS`)).toEqual([]);
    const outside = Object.entries(READERS).flatMap(([key, { reads }]) => reads.filter((read) => !inRoots(read)).map((read) => `${key} reads ${read}, outside READ_ROOTS`));
    expect(outside).toEqual([]);
  });

  it("keeps process spawns, promise file reads and imports computed at run time out of the closure", () => {
    const risky = code.filter((file) => /child_process|node:fs\/promises|\bfs\.promises\b|\bimport\.meta\.glob\b|\bimport\((?!\s*["'])|\brequire\((?!\s*["'])/.test(sourceOf(file))).map((file) => chainOf(parent, file));
    expect(risky).toEqual([]);
  });
});
