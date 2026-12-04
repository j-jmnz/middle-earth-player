import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { GOLDEN_FILES } from "./test-sequencer.ts";

// Skipping the game files whose inputs did not change since a green run (docs/architecture.md, Tests). The files that play whole games are most of
// the suite, and a change to a screen, a doc or a script cannot move them. One hash covers the inputs of every game file, because each of them imports
// the whole effect list and reads data/: the files under INPUT_ROOTS, the lockfile, the lockfile pnpm installed from (node_modules/.pnpm/lock.yaml), the test
// configuration and Node's full version. A green run
// writes the hash and the game files that passed under it to .cache/test-green.json (scripts/tools/test-green-reporter.ts); a later plain run excludes
// those files when the hash is the same (vitest.config.mts). `scripts/checks/game-inputs.test.ts` holds the roots to what the game files import and read.

/** The test files that play whole games: the goldens, both smokes, the fixtures and the Nightmare games. Globs from the repository root. */
export const GAME_FILES: readonly string[] = [
  GOLDEN_FILES,
  "src/campaign/starter/golden.test.ts",
  "scripts/card-smoke/suite-*.test.ts",
  "scripts/card-smoke/encounter-sweep-*.test.ts",
  "src/campaign/fixtures.test.ts",
  "src/campaign/fixtures-standalone-*.test.ts",
  "src/campaign/nightmare-games*.test.ts",
];

/**
 * What a game file can read, as repository paths: a folder (every file under it) or a file. src/play and src/ui are listed by the folders and files the games
 * reach (the auto-player's payment helper imports src/play/choice/pay.ts and the sheets' types, which import the words, readouts and icon map; the temporary
 * catalog imports src/screens/images/policy.ts), not whole: a change to the table's canvas, chrome or spotlight leaves the games as they were.
 * `scripts/checks/game-inputs.test.ts` fails when a game file imports or reads outside this list.
 */
export const INPUT_ROOTS: readonly string[] = [
  "src/rules",
  "src/catalog",
  "src/effects",
  "src/campaign",
  "src/play/canvas/picture-key.ts",
  "src/play/cards",
  "src/play/choice",
  "src/play/layout",
  "src/play/phases",
  "src/play/readouts",
  "src/play/store",
  "src/play/words",
  "src/screens/images/policy.ts",
  "src/ui/icon-map.ts",
  "src/ui/icons/generated.ts",
  "src/ui/sound/slots.ts",
  "data",
  "test",
  "scripts/card-smoke",
  "scripts/e2e",
  "scripts/game",
  "scripts/data",
  "scripts/build",
  "scripts/codes.ts",
  "scripts/log.ts",
  "scripts/tools/test-green.ts",
  "scripts/tools/test-green-reporter.ts",
  "scripts/tools/test-sequencer.ts",
  "pnpm-lock.yaml",
  "package.json",
  "vitest.config.mts",
  "tsconfig.json",
];

export const STAMP_FILE = path.join(".cache", "test-green.json");

export type GreenStamp = { hash: string; files: string[] };

/** Whether a repository path (`/` separators) is a game file. */
export const isGameFile = (file: string): boolean => GAME_FILES.some((glob) => path.matchesGlob(file, glob));

const flagOn = (value: string | undefined): boolean => value !== undefined && value !== "" && value !== "0" && value !== "false";

// The flags a plain run may carry. Any other argument (a file filter, -t, --changed, --watch, -u, --dir, a flag's value after a space) is a person
// choosing what runs, so everything is played.
const PLAIN_FLAGS = /^--(shard=\d+\/\d+|reporter=\S+|silent|no-color|color|passWithNoTests|bail=\d+|maxWorkers=\S+)$/;

export type RunFacts = { env: Readonly<Record<string, string | undefined>>; argv: readonly string[] };
export type Verdict = { skip: true } | { skip: false; why: string };

/** Whether this run may skip the game files a green run covered, as a pure function of the environment and the arguments of the process. When in doubt, no. */
export function skipVerdict({ env, argv }: RunFacts): Verdict {
  if (flagOn(env.TEST_ALL_GAMES)) return { skip: false, why: "TEST_ALL_GAMES is set (pnpm test --all-games)" };
  if (flagOn(env.CI) && !flagOn(env.TEST_SKIP_GREEN_GAMES)) return { skip: false, why: "CI run that did not opt in (TEST_SKIP_GREEN_GAMES)" };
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

/** The stamp after a run: the files that passed join the list under the same hash, the files that failed leave it, another hash starts a new list. */
export function nextStamp(old: GreenStamp | null, hash: string, passed: readonly string[], failed: readonly string[]): GreenStamp {
  const kept = old !== null && old.hash === hash ? old.files : [];
  const files = [...new Set([...kept, ...passed])].filter((file) => !failed.includes(file) && isGameFile(file)).sort();
  return { hash, files };
}

export function readStamp(root: string): GreenStamp | null {
  try {
    const value: unknown = JSON.parse(fs.readFileSync(path.join(root, STAMP_FILE), "utf8"));
    if (typeof value !== "object" || value === null) return null;
    const { hash, files } = value as { hash?: unknown; files?: unknown };
    if (typeof hash !== "string" || !Array.isArray(files) || !files.every((file) => typeof file === "string")) return null;
    return { hash, files: files as string[] };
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

function git(root: string, args: string[]): string | null {
  const result = spawnSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  return result.status === 0 ? result.stdout : null;
}

/** The id git gives a file of this content, so a file changed and put back hashes as the clean tree does. */
function blobId(file: string): string | null {
  try {
    const stat = fs.lstatSync(file);
    if (!stat.isFile() && !stat.isSymbolicLink()) return null;
    const content = stat.isSymbolicLink() ? Buffer.from(fs.readlinkSync(file)) : fs.readFileSync(file);
    return createHash("sha1").update(`blob ${content.length}\0`).update(content).digest("hex");
  } catch {
    return null;
  }
}

/** The lockfile pnpm wrote when it installed, relative to the root: the packages in node_modules, as opposed to the pnpm-lock.yaml a pull brought. */
export const INSTALLED_LOCK = path.join("node_modules", ".pnpm", "lock.yaml");

/**
 * The hash of everything a game file can read: the path and content of each file under `roots` (the tracked files by git's blob id, the files git
 * shows as changed or untracked and not ignored from the working tree), the roots, the installed lockfile and Node's full version. Null without git and
 * without an installed lockfile (nothing is skipped before `pnpm install`). About a tenth of a second warm.
 */
export function computeInputHash(root: string, roots: readonly string[] = INPUT_ROOTS): string | null {
  const installed = blobId(path.join(root, INSTALLED_LOCK));
  if (installed === null) return null;
  const listed = git(root, ["ls-files", "-z", "-s", "--", ...roots]);
  const status = git(root, ["status", "--porcelain=v1", "-z", "--untracked-files=all", "--", ...roots]);
  if (listed === null || status === null) return null;
  const ids = new Map<string, string>();
  for (const entry of listed.split("\0")) {
    const tab = entry.indexOf("\t");
    if (tab < 0) continue;
    const [mode = "", id = ""] = entry.slice(0, tab).split(" ");
    if (mode !== "160000") ids.set(entry.slice(tab + 1), id);
  }
  const fields = status.split("\0");
  for (let at = 0; at < fields.length; at += 1) {
    const field = fields[at] ?? "";
    if (field.length < 4) continue;
    const code = field.slice(0, 2);
    const file = field.slice(3);
    // A rename or a copy names its source in the next field.
    if (code.includes("R") || code.includes("C")) {
      at += 1;
      if (code.includes("R")) ids.delete(fields[at] ?? "");
    }
    const id = blobId(path.join(root, file));
    if (id === null) ids.delete(file);
    else ids.set(file, id);
  }
  const hash = createHash("sha256");
  hash.update(`node ${process.version}\ninstalled ${installed}\n${roots.join(",")}\n`);
  for (const file of [...ids.keys()].sort()) hash.update(`${file}\0${ids.get(file)}\n`);
  return hash.digest("hex");
}

const memo = new Map<string, string | null>();

/** The hash once per process and root: a run is judged by the inputs it started with. */
export function inputHash(root: string): string | null {
  if (!memo.has(root)) memo.set(root, computeInputHash(root));
  return memo.get(root) ?? null;
}

/**
 * The stamp a run reads. A CI run that opted in takes the one decision of the workflow's `green` job from `TEST_GREEN_UNDER` (the hash that job restored a
 * stamp for: every game file was green under it), so every shard acts on the same outcome; any other run reads .cache/test-green.json.
 */
function stampOf(root: string, { env }: RunFacts): GreenStamp | null {
  const under = env.TEST_GREEN_UNDER;
  if (flagOn(env.CI) && flagOn(env.TEST_SKIP_GREEN_GAMES) && under !== undefined && under !== "") return { hash: under, files: trackedGameFiles(root) };
  return readStamp(root);
}

/** What vitest.config.mts skips and prints: the stamp's game files when this run may skip, and the line for it. */
export function plannedSkip(root: string, facts: RunFacts): { files: string[]; line: string | null } {
  if (!skipVerdict(facts).skip) return { files: [], line: null };
  const files = skippedGames(stampOf(root, facts), inputHash(root));
  return { files, line: skipLine(files.length) };
}

// The CI side (.github/workflows/test.yml): `hash` prints the input hash of the checkout, `stamp` writes a stamp that lists every game file of the checkout
// under that hash, for the job that saves it after a push to main played everything.
function trackedGameFiles(root: string): string[] {
  const listed = git(root, ["ls-files", "-z"]);
  if (listed === null) throw new Error("git ls-files failed");
  return listed.split("\0").filter((file) => file !== "" && isGameFile(file));
}

function main(): void {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
  const [command] = process.argv.slice(2);
  const hash = computeInputHash(root);
  if (hash === null) throw new Error("no input hash: git is not available here");
  if (command === "hash") process.stdout.write(`${hash}\n`);
  else if (command === "stamp") {
    writeStamp(root, { hash, files: trackedGameFiles(root).sort() });
    process.stdout.write(`${hash}\n`);
  } else throw new Error("usage: node scripts/tools/test-green.ts hash|stamp");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
