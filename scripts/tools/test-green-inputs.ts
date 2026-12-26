import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import { isGameFile } from "./test-game-files.ts";

// What the game files read, and the one hash of it (scripts/tools/test-green.ts). The code is found, not listed: the static imports of every game file, `@/` and
// relative, followed to the end, so a change to a screen, another test or a tool leaves the hash as it was. What the games read from the disk at run time is listed
// (READ_ROOTS). `scripts/checks/game-inputs.test.ts` holds both: no import of the closure is unresolved, ignored by git or computed at run time, and every reader is reviewed.

/** The folders and files a game file reads at run time, and the configuration every run depends on, as repository paths. */
export const READ_ROOTS: readonly string[] = [
  "src/campaign/scenarios/*/golden.json",
  "src/campaign/starter/golden",
  "src/catalog/version.ts",
  "data/campaigns",
  "data/cards",
  "data/printed",
  "data/raw/ringsdb/packs.json",
  "data/rules/entries.json",
  "data/scenarios",
  "data/sources.json",
  "scripts/tools/test-game-files.ts",
  "scripts/tools/test-green-inputs.ts",
  "scripts/tools/test-green-main.ts",
  "scripts/tools/test-green-reporter.ts",
  "scripts/tools/test-green.ts",
  "scripts/tools/test-sequencer.ts",
  "pnpm-lock.yaml",
  "package.json",
  "vitest.config.mts",
  "tsconfig.json",
];

/** Whether a repository path lies in one of the roots: a folder, a file or a glob. */
export const inRoots = (file: string, roots: readonly string[] = READ_ROOTS): boolean => roots.some((root) => file === root || file.startsWith(`${root}/`) || (root.includes("*") && file.endsWith(path.posix.basename(root)) && path.matchesGlob(file, root)));

/** The lockfile pnpm wrote when it installed, relative to the root: the packages in node_modules, as opposed to the pnpm-lock.yaml a pull brought. */
export const INSTALLED_LOCK = path.join("node_modules", ".pnpm", "lock.yaml");

const EXTENSIONS = ["", ".ts", ".tsx", ".js", ".mjs", ".json", ".sql", "/index.ts", "/index.tsx"];
export const CODE = /\.(ts|tsx|mts|js|mjs)$/;

export type Closure = {
  /** Every file the games import, transitively, as repository paths, each with the file that first imported it (null for a game file). */
  parent: Map<string, string | null>;
  unresolved: string[];
};

const isFile = (file: string): boolean => fs.statSync(file, { throwIfNoEntry: false })?.isFile() === true;

/** Follows the static imports of the files (repository paths with `/` separators). About a third of a second for every game file. */
export function closureOf(root: string, files: readonly string[]): Closure {
  const parent = new Map<string, string | null>(files.map((file) => [file, null]));
  const unresolved: string[] = [];
  const queue = [...files];
  if (queue.length === 0) return { parent, unresolved };
  // Loaded here: most vitest runs hash nothing.
  const ts = createRequire(import.meta.url)("typescript") as typeof import("typescript");
  for (let at = 0; at < queue.length; at += 1) {
    const file = queue[at] ?? "";
    if (!CODE.test(file) || !isFile(path.join(root, file))) continue;
    for (const { fileName } of ts.preProcessFile(fs.readFileSync(path.join(root, file), "utf8"), true, true).importedFiles) {
      // A package or a node: module is not a project file.
      if (!fileName.startsWith("@/") && !fileName.startsWith(".")) continue;
      const base = fileName.startsWith("@/") ? path.posix.join("src", fileName.slice(2)) : path.posix.join(path.posix.dirname(file), fileName);
      const found = EXTENSIONS.map((extension) => base + extension).find((candidate) => isFile(path.join(root, candidate)));
      if (found === undefined) unresolved.push(`${file} imports ${fileName}`);
      else if (!parent.has(found)) {
        parent.set(found, file);
        queue.push(found);
      }
    }
  }
  return { parent, unresolved };
}

export function gitOutput(root: string, args: string[]): string | null {
  const result = spawnSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  return result.status === 0 ? result.stdout : null;
}

/** The id git gives a file of this content, so a file changed and put back hashes as the clean tree does. */
export function blobId(file: string): string | null {
  try {
    const stat = fs.lstatSync(file);
    if (!stat.isFile() && !stat.isSymbolicLink()) return null;
    const content = stat.isSymbolicLink() ? Buffer.from(fs.readlinkSync(file)) : fs.readFileSync(file);
    return createHash("sha1").update(`blob ${content.length}\0`).update(content).digest("hex");
  } catch {
    return null;
  }
}

/** A tree: each file's path and git's id of its content. */
export type Tree = ReadonlyMap<string, string>;

function parseListing(listing: string, idField: number): Map<string, string> {
  const ids = new Map<string, string>();
  for (const entry of listing.split("\0")) {
    const tab = entry.indexOf("\t");
    if (tab < 0) continue;
    const fields = entry.slice(0, tab).split(" ");
    if (fields[0] !== "160000") ids.set(entry.slice(tab + 1), fields[idField] ?? "");
  }
  return ids;
}

/** The working tree: the tracked files by git's blob id, and those git shows as changed or untracked and not ignored as they lie on the disk. Null without git. */
export function workingTree(root: string): Tree | null {
  const listed = gitOutput(root, ["ls-files", "-z", "-s"]);
  const status = gitOutput(root, ["status", "--porcelain=v1", "-z", "--untracked-files=all"]);
  if (listed === null || status === null) return null;
  const ids = parseListing(listed, 1);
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
  return ids;
}

/** The tree of a commit, or null when git does not have it (a shallow clone). */
export function commitTree(root: string, commit: string): Tree | null {
  const listed = gitOutput(root, ["ls-tree", "-r", "-z", "--full-tree", commit]);
  return listed === null ? null : parseListing(listed, 2);
}

/** Every input of the working tree: the closure of its game files and the files under the roots, in path order. */
export function inputFiles(root: string, tree: Tree, roots: readonly string[] = READ_ROOTS): string[] {
  const files = new Set(closureOf(root, [...tree.keys()].filter(isGameFile)).parent.keys());
  for (const file of tree.keys()) if (inRoots(file, roots)) files.add(file);
  return [...files].sort();
}

/**
 * The hash of everything a game file can read: the path and content of each input, the roots, the installed lockfile and Node's full version. Null without git and
 * without an installed lockfile (nothing is skipped before `pnpm install`). About half a second.
 */
export function computeInputHash(root: string, roots: readonly string[] = READ_ROOTS): string | null {
  const installed = blobId(path.join(root, INSTALLED_LOCK));
  if (installed === null) return null;
  const tree = workingTree(root);
  if (tree === null) return null;
  const hash = createHash("sha256");
  hash.update(`node ${process.version}\ninstalled ${installed}\n${roots.join(",")}\n`);
  // An input git ignores is in no tree: it is hashed from the disk (the guard test refuses one).
  for (const file of inputFiles(root, tree, roots)) hash.update(`${file}\0${tree.get(file) ?? blobId(path.join(root, file)) ?? "missing"}\n`);
  return hash.digest("hex");
}
