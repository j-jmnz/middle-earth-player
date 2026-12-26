import fs from "node:fs";
import path from "node:path";

import { isGameFile } from "./test-game-files.ts";
import { computeInputHash, workingTree } from "./test-green-inputs.ts";
import { greenOnMain, type AskGreen } from "./test-green-main.ts";

// Skipping the game files whose inputs did not change since a green run, for local runs only: CI plays every game and neither reads nor writes a stamp (docs/architecture.md, Shards and skipped games). The files that play whole games are most of
// the suite, and a change to a screen, a doc or a script cannot move them. One hash covers the inputs of every game file (scripts/tools/test-green-inputs.ts), because each of them imports the whole effect list and reads data/.
// A green run writes the hash and the game files that passed under it to .cache/test-green.json (scripts/tools/test-green-reporter.ts); a later plain run excludes those files when the hash is the same (vitest.config.mts).
// With no stamp for the hash, a run whose inputs are those of a commit of `main` that CI played green takes that commit's word (scripts/tools/test-green-main.ts) and writes it as the stamp.

export const STAMP_FILE = path.join(".cache", "test-green.json");

/** The game files green under a hash, and those whose last run here failed under it. */
export type GreenStamp = { hash: string; files: string[]; failed: string[] };

const flagOn = (value: string | undefined): boolean => value !== undefined && value !== "" && value !== "0" && value !== "false";

// The flags a plain run may carry. Any other argument (a file filter, -t, --changed, --watch, -u, --dir, a flag's value after a space) is a person
// choosing what runs, so everything is played.
const PLAIN_FLAGS = /^--(shard=\d+\/\d+|reporter=\S+|silent|no-color|color|passWithNoTests|bail=\d+|maxWorkers=\S+)$/;

export type RunFacts = { env: Readonly<Record<string, string | undefined>>; argv: readonly string[] };
export type Verdict = { skip: true } | { skip: false; why: string };

/** Whether this run may skip the game files a green run covered, as a pure function of the environment and the arguments of the process. When in doubt, no. */
export function skipVerdict({ env, argv }: RunFacts): Verdict {
  if (flagOn(env.TEST_ALL_GAMES)) return { skip: false, why: "TEST_ALL_GAMES is set (pnpm test --all-games)" };
  if (flagOn(env.CI)) return { skip: false, why: "CI plays every game (CI is set)" };
  const [, entry = "", command, ...rest] = argv;
  if (!/(^|[\\/])vitest(\.m?js)?$/.test(entry)) return { skip: false, why: "not started by the vitest command" };
  if (command !== "run") return { skip: false, why: `vitest ${command ?? ""} is not a plain run` };
  const odd = rest.find((arg) => !PLAIN_FLAGS.test(arg));
  if (odd !== undefined) return { skip: false, why: `the argument ${odd} names what to run` };
  return { skip: true };
}

/** The game files a stamp covers under `hash`: none when there is no stamp, no hash (no git) or another hash. */
export function skippedGames(stamp: GreenStamp | null, hash: string | null): string[] {
  if (stamp === null || hash === null || stamp.hash !== hash) return [];
  return [...new Set(stamp.files.filter(isGameFile))].sort();
}

/** The one line a run that skips prints, or null when it skips nothing. */
export function skipLine(count: number): string | null {
  if (count === 0) return null;
  return `test: skipped ${count} game files (goldens, smokes, fixtures, Nightmare games): their inputs are unchanged since a green run. \`pnpm test --all-games\` plays them.`;
}

/** The stamp after a run: the files that passed join the list under the same hash, the files that failed leave it and are named, another hash starts a new stamp. */
export function nextStamp(old: GreenStamp | null, hash: string, passed: readonly string[], failed: readonly string[]): GreenStamp {
  const same = old !== null && old.hash === hash ? old : null;
  const files = [...new Set([...(same?.files ?? []), ...passed])].filter((file) => !failed.includes(file) && isGameFile(file)).sort();
  const broken = [...new Set([...(same?.failed ?? []), ...failed])].filter((file) => !files.includes(file) && isGameFile(file)).sort();
  return { hash, files, failed: broken };
}

const isPaths = (value: unknown): value is string[] => Array.isArray(value) && value.every((file) => typeof file === "string");

export function readStamp(root: string): GreenStamp | null {
  try {
    const value: unknown = JSON.parse(fs.readFileSync(path.join(root, STAMP_FILE), "utf8"));
    if (typeof value !== "object" || value === null) return null;
    const { hash, files, failed } = value as { hash?: unknown; files?: unknown; failed?: unknown };
    return typeof hash === "string" && isPaths(files) && isPaths(failed) ? { hash, files, failed } : null;
  } catch {
    return null;
  }
}

export function writeStamp(root: string, stamp: GreenStamp): void {
  const file = path.join(root, STAMP_FILE);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temporary = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, `${JSON.stringify(stamp, null, 1)}\n`);
  fs.renameSync(temporary, file);
}

const memo = new Map<string, string | null>();

/** The hash once per process and root: a run is judged by the inputs it started with. */
export function inputHash(root: string): string | null {
  if (!memo.has(root)) memo.set(root, computeInputHash(root));
  return memo.get(root) ?? null;
}

/** The line of a run that takes main's word for the games, with the commit CI played. */
export function mainLine(count: number, commit: string): string {
  return `test: skipped ${count} game files (goldens, smokes, fixtures, Nightmare games): nothing they read differs from ${commit.slice(0, 10)} on main, where CI played them all. \`pnpm test --all-games\` plays them.`;
}

/**
 * What vitest.config.mts skips and prints, when this run may skip: the game files green here under the tree's hash, and with main's word for the rest every one but those that
 * failed here, so CI's green never hides a local failure.
 */
export function plannedSkip(root: string, facts: RunFacts, ask?: AskGreen): { files: string[]; line: string | null } {
  const none = { files: [], line: null };
  if (!skipVerdict(facts).skip) return none;
  const hash = inputHash(root);
  if (hash === null) return none;
  const read = readStamp(root);
  const stamp = read?.hash === hash ? read : { hash, files: [], failed: [] };
  const games = [...(workingTree(root)?.keys() ?? [])].filter(isGameFile);
  const open = games.filter((file) => !stamp.files.includes(file) && !stamp.failed.includes(file));
  const commit = open.length > 0 ? greenOnMain(root, ask) : null;
  if (commit === null) return { files: skippedGames(stamp, hash), line: skipLine(skippedGames(stamp, hash).length) };
  const taken = nextStamp(stamp, hash, open, []);
  writeStamp(root, taken);
  return { files: taken.files, line: mainLine(taken.files.length, commit) };
}
