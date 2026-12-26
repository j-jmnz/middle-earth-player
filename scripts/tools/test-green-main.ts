import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

import { isGameFile } from "./test-game-files.ts";
import { blobId, commitTree, gitOutput, inputFiles, INSTALLED_LOCK, inRoots, workingTree, type Tree } from "./test-green-inputs.ts";

// CI's green runs on `main` as a green stamp (scripts/tools/test-green.ts). A new checkout, a cloud session's among them, has no run of its own, but CI played every game on
// each commit of `main` it finished. When nothing a game reads differs between the working tree and such a commit, its games are the ones a local run would play.
// Everything is decided from git first: GitHub is asked only when the branch point already has the same inputs, and any doubt (no `gh`, no network, no
// green run, another Node major version than CI's, packages that are not the lockfile's) plays every game.

const ON_MAIN = 30;
const ASK_TIMEOUT_MS = 10_000;

/** The commits of `main` whose test workflow is green, as GitHub answers; an empty list when it cannot be asked. */
export type AskGreen = (root: string) => readonly string[];

export const askGreen: AskGreen = (root) => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")) as { repository?: { url?: string } };
  const slug = /github\.com\/([\w.-]+\/[\w.-]+?)(?:\.git)?$/.exec(manifest.repository?.url ?? "")?.[1];
  if (slug === undefined) return [];
  // `push` runs only: a pull request's run is on its merge with main, not on the commit it names. `success` is the whole workflow, every shard among its jobs.
  const query = `repos/${slug}/actions/workflows/test.yml/runs?branch=main&event=push&status=success&per_page=${ON_MAIN}`;
  const asked = spawnSync("gh", ["api", query, "--jq", ".workflow_runs[].head_sha"], { cwd: root, encoding: "utf8", timeout: ASK_TIMEOUT_MS, stdio: ["ignore", "pipe", "ignore"] });
  return asked.status === 0 ? asked.stdout.split("\n").filter((line) => /^[0-9a-f]{40}$/.test(line)) : [];
};

// Without its extension or `/index`, so a file that would have taken an import from another is seen.
const stem = (file: string): string => file.replace(/\.(ts|tsx|js|mjs|json|sql)$/, "").replace(/\/index$/, "");

/** Whether every input of the working tree is the same in the other tree, and the other tree holds no input this one lacks. */
export function sameInputs(inputs: readonly string[], mine: Tree, other: Tree): boolean {
  if (inputs.some((file) => mine.get(file) === undefined || mine.get(file) !== other.get(file))) return false;
  const stems = new Set(inputs.map(stem));
  for (const file of other.keys()) if (!mine.has(file) && (inRoots(file) || isGameFile(file) || stems.has(stem(file)))) return false;
  return true;
}

/** Whether this machine runs the games as CI does: the packages of the lockfile and CI's major version of Node. */
function runsAsCi(root: string, tree: Tree): boolean {
  const installed = blobId(path.join(root, INSTALLED_LOCK));
  if (installed === null || installed !== tree.get("pnpm-lock.yaml")) return false;
  const action = path.join(root, ".github", "actions", "install", "action.yml");
  const major = fs.existsSync(action) ? /node-version: (\d+)/.exec(fs.readFileSync(action, "utf8"))?.[1] : undefined;
  return major !== undefined && major === process.versions.node.split(".")[0];
}

/** A commit of `main` that CI played green and whose inputs are the working tree's, or null. */
export function greenOnMain(root: string, ask: AskGreen = askGreen): string | null {
  const base = gitOutput(root, ["merge-base", "HEAD", "origin/main"])?.trim();
  if (!base) return null;
  const mine = workingTree(root);
  if (mine === null || !runsAsCi(root, mine)) return null;
  const inputs = inputFiles(root, mine);
  const matches = (commit: string): boolean => {
    const other = commitTree(root, commit);
    return other !== null && sameInputs(inputs, mine, other);
  };
  if (!matches(base)) return null;
  // The branch point's own run may have been cancelled by the next push, so its neighbours on main count too, when their inputs are the same.
  const line = gitOutput(root, ["rev-list", "--first-parent", `--max-count=${ON_MAIN}`, "origin/main"])?.split("\n").filter((commit) => commit !== "") ?? [];
  const green = new Set(ask(root));
  if (green.has(base)) return base;
  return line.find((commit) => green.has(commit) && matches(commit)) ?? null;
}
