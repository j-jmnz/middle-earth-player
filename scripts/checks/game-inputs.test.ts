import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

import ts from "typescript";
import { describe, expect, it } from "vitest";

import { GAME_FILES, INPUT_ROOTS, isGameFile } from "../tools/test-green.ts";

// Skipping a game file when its inputs did not change (scripts/tools/test-green.ts) is sound only if INPUT_ROOTS holds everything a game file can
// read. This test walks the static imports of every game file, `@/` and relative, and fails with the import chain when one reaches a project file
// outside the roots or a file git ignores (an ignored file is not hashed). It also finds the files of that closure that read the disk at run time
// and holds them to the reviewed list below: a new reader, or a reader of a folder outside the roots, fails with the step to take.

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const EXTENSIONS = ["", ".ts", ".tsx", ".js", ".mjs", ".json", ".sql", "/index.ts", "/index.tsx"];
const CODE = /\.(ts|tsx|mts|js|mjs)$/;

const inRoots = (file: string): boolean => INPUT_ROOTS.some((root) => file === root || file.startsWith(`${root}/`));

function git(args: string[]): string {
  return execFileSync("git", args, { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

function resolveImport(from: string, specifier: string): string | undefined | null {
  let base: string;
  if (specifier.startsWith("@/")) base = path.join(ROOT, "src", specifier.slice(2));
  else if (specifier.startsWith(".")) base = path.resolve(path.dirname(from), specifier);
  // A package or a node: module is not a project file.
  else return null;
  return EXTENSIONS.map((extension) => base + extension).find((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
}

type Closure = { parent: Map<string, string | null>; unresolved: string[] };

// Every file the game files import, transitively, each with the file that first imported it.
function closureOf(games: readonly string[]): Closure {
  const parent = new Map<string, string | null>(games.map((game) => [game, null]));
  const unresolved: string[] = [];
  const queue = [...games];
  for (let at = 0; at < queue.length; at += 1) {
    const file = queue[at] ?? "";
    if (!CODE.test(file)) continue;
    for (const { fileName } of ts.preProcessFile(fs.readFileSync(file, "utf8"), true, true).importedFiles) {
      const found = resolveImport(file, fileName);
      if (found === undefined) unresolved.push(`${path.relative(ROOT, file)} imports ${fileName}`);
      else if (found !== null && !parent.has(found)) {
        parent.set(found, file);
        queue.push(found);
      }
    }
  }
  return { parent, unresolved };
}

const relative = (file: string): string => path.relative(ROOT, file).split(path.sep).join("/");

function chainOf(parent: Map<string, string | null>, file: string): string {
  const chain: string[] = [];
  for (let at: string | null | undefined = file; at; at = parent.get(at)) chain.push(relative(at));
  return chain.reverse().join(" -> ");
}

const games = git(["ls-files", "-z"])
  .split("\0")
  .filter((file) => file !== "" && isGameFile(file))
  .map((file) => path.join(ROOT, file));
const { parent, unresolved } = closureOf(games);

// What the files of the closure may read at run time. A file that reads with a path built from `import.meta.url` or a data folder argument lists each folder or file it reads;
// each must be inside INPUT_ROOTS, or be named in `notInputs` with the reason it cannot change what a game plays.
const READ_CALL = /\b(readFileSync|readdirSync|readFile|readdir|existsSync|statSync|lstatSync|openSync|createReadStream|new URL\(|import\.meta\.(url|dirname|filename|resolve)|process\.cwd\()/;
const GOLDEN_BESIDE = "the golden.json beside the test";
type Reader = { reads: string[]; notInputs?: string[] };
const READERS: Record<string, Reader> = {
  [GOLDEN_BESIDE]: { reads: ["src/campaign/scenarios", "src/campaign/starter/golden"] },
  "scripts/build/catalog.ts": { reads: ["data/printed", "data/sources.json", "data/raw/ringsdb/packs.json", "data/campaigns/index.json", "data/progression.json", "src/catalog/version.ts"] },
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
  "test/harness/golden-moved.ts": { reads: ["src/campaign/scenarios"] },
  "test/harness/golden-state.ts": { reads: ["src/campaign/scenarios"] },
  "test/harness/golden-suite.ts": { reads: ["src/campaign/scenarios"] },
  "test/harness/reached.ts": { reads: [], notInputs: [".agent/unreached: written by the reader check for `pnpm test scenario`, never read by a game"] },
};

const isGoldenTest = (file: string): boolean => path.matchesGlob(file, "src/campaign/scenarios/*/golden.test.ts") || file === "src/campaign/starter/golden.test.ts";

describe("the inputs of the game files (scripts/tools/test-green.ts)", () => {
  it("finds the game files and resolves every import of their closure", () => {
    expect(games.length).toBeGreaterThan(100);
    expect(GAME_FILES.every((glob) => games.some((file) => path.matchesGlob(relative(file), glob)))).toBe(true);
    expect(unresolved).toEqual([]);
  });

  it("holds every project file a game file imports inside INPUT_ROOTS, tracked or untracked and not ignored", () => {
    const outside = [...parent.keys()].filter((file) => !inRoots(relative(file))).map((file) => `${chainOf(parent, file)}: add ${relative(file)} or its folder to INPUT_ROOTS (scripts/tools/test-green.ts)`);
    expect(outside).toEqual([]);
    const files = [...parent.keys()].map(relative);
    // Exit status 1 means no path is ignored.
    const check = spawnSync("git", ["check-ignore", "--stdin", "-z"], { cwd: ROOT, encoding: "utf8", input: `${files.join("\0")}\0` });
    expect(check.status === 0 || check.status === 1).toBe(true);
    const ignored = check.stdout.split("\0").filter((file) => file !== "");
    expect(ignored.map((file) => `${file} is ignored by git, so the input hash misses it`)).toEqual([]);
  });

  it("holds every folder INPUT_ROOTS names to an existing path", () => {
    expect(INPUT_ROOTS.filter((root) => !fs.existsSync(path.join(ROOT, root)))).toEqual([]);
  });

  it("holds every run-time read of the closure to a folder inside INPUT_ROOTS", () => {
    const readers = new Map<string, string>();
    for (const file of parent.keys()) {
      const name = relative(file);
      if (!CODE.test(name) || !READ_CALL.test(fs.readFileSync(file, "utf8"))) continue;
      readers.set(isGoldenTest(name) ? GOLDEN_BESIDE : name, name);
    }
    const unreviewed = [...readers].filter(([key]) => !(key in READERS)).map(([, name]) => `${chainOf(parent, path.join(ROOT, name))} reads the disk at run time: add the folders it reads to INPUT_ROOTS (scripts/tools/test-green.ts) and list the file in READERS`);
    expect(unreviewed).toEqual([]);
    const stale = Object.keys(READERS).filter((key) => !readers.has(key));
    expect(stale.map((key) => `${key} no longer reads the disk or leaves the closure: delete it from READERS`)).toEqual([]);
    const outside = Object.entries(READERS).flatMap(([key, { reads }]) => reads.filter((read) => !inRoots(read)).map((read) => `${key} reads ${read}, outside INPUT_ROOTS`));
    expect(outside).toEqual([]);
  });

  it("keeps process spawns and promise file reads out of the closure", () => {
    const risky = [...parent.keys()].filter((file) => CODE.test(file) && /child_process|node:fs\/promises|\bfs\.promises\b/.test(fs.readFileSync(file, "utf8"))).map((file) => chainOf(parent, file));
    expect(risky).toEqual([]);
  });
});
