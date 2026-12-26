import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { INSTALLED_LOCK } from "./test-green-inputs.ts";
import { greenOnMain } from "./test-green-main.ts";
import { nextStamp, plannedSkip, readStamp, writeStamp, type RunFacts } from "./test-green.ts";

// Main's word for the games (scripts/tools/test-green-main.ts), on a small repository whose origin/main is a ref this test moves. GitHub is a list handed in; no game is played.

const GAME = "src/campaign/fixtures.test.ts";
const SMOKE = "scripts/card-smoke/suite-1.test.ts";
const PLAIN: RunFacts = { env: {}, argv: ["node", "/repo/node_modules/vitest/vitest.mjs", "run"] };
const NODE_MAJOR = process.versions.node.split(".")[0];

let dir: string;
const git = (...args: string[]): string => execFileSync("git", args, { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
function put(file: string, content: string): void {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
  fs.writeFileSync(path.join(dir, file), content);
}
function commit(): string {
  git("add", "-A");
  git("commit", "-q", "--allow-empty", "-m", "x");
  return git("rev-parse", "HEAD");
}
/** Commits the tree and moves origin/main to it. */
function onMain(): string {
  const sha = commit();
  git("update-ref", "refs/remotes/origin/main", sha);
  return sha;
}

let first: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "test-green-main-"));
  git("init", "-q");
  git("config", "user.email", "t@example.com");
  git("config", "user.name", "t");
  put(".gitignore", "node_modules\n.cache\n");
  put("pnpm-lock.yaml", "lock 1");
  put(INSTALLED_LOCK, "lock 1");
  put(".github/actions/install/action.yml", `with:\n  node-version: ${NODE_MAJOR}\n`);
  put(GAME, 'import { rule } from "@/rules/rule";\n');
  put(SMOKE, "");
  put("src/rules/rule.ts", 'export { part } from "./part.ts";\n');
  put("src/rules/part.ts", "export const part = 1;\n");
  put("src/rules/unread.ts", "export const other = 1;\n");
  put("src/screens/table.tsx", "1");
  put("data/cards/a.json", "1");
  first = onMain();
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

describe("a green commit of main with the tree's inputs", () => {
  it("is the branch point, whatever the branch changed that no game reads", () => {
    put("src/screens/table.tsx", "2");
    put("src/rules/unread.ts", "export const other = 2;\n");
    put("src/rules/rule.test.ts", "new");
    expect(greenOnMain(dir, () => [first])).toBe(first);
    commit();
    expect(greenOnMain(dir, () => [first])).toBe(first);
  });

  it.each([
    ["a file a game imports", () => put("src/rules/rule.ts", "export const rule = 2;\n")],
    ["a file such a file imports", () => put("src/rules/part.ts", "export const part = 2;\n")],
    ["a game file", () => put(GAME, "")],
    ["a new game file", () => put("scripts/card-smoke/suite-2.test.ts", "")],
    ["a deleted game file", () => fs.rmSync(path.join(dir, SMOKE))],
    ["data", () => put("data/cards/a.json", "2")],
    ["new data", () => put("data/cards/b.json", "1")],
    ["deleted data", () => fs.rmSync(path.join(dir, "data/cards/a.json"))],
    ["the lockfile", () => put("pnpm-lock.yaml", "lock 2")],
  ])("is none after a change to %s, committed or not, and GitHub is not asked", (_name, change) => {
    const ask = vi.fn(() => [first]);
    change();
    expect(greenOnMain(dir, ask)).toBeNull();
    commit();
    expect(greenOnMain(dir, ask)).toBeNull();
    expect(ask).not.toHaveBeenCalled();
  });

  it("is none when main holds a file that would have taken an import from the one the tree reads", () => {
    put("src/rules/part.ts", "export const part = 1;\n");
    put("src/rules/rule.ts", 'export { part } from "./part";\n');
    put("src/rules/part/index.ts", "export const part = 1;\n");
    fs.rmSync(path.join(dir, "src/rules/part.ts"));
    const both = "export const part = 2;\n";
    put("src/rules/part.ts", both);
    const main = onMain();
    fs.rmSync(path.join(dir, "src/rules/part.ts"));
    expect(greenOnMain(dir, () => [main])).toBeNull();
  });

  it("is a neighbour on main when the branch point's own run was cancelled, and only one with the same inputs", () => {
    put("src/screens/table.tsx", "2");
    const cancelled = onMain();
    expect(greenOnMain(dir, () => [first])).toBe(first);
    git("checkout", "-q", "-b", "branch");
    git("checkout", "-q", "--detach");
    put("data/cards/a.json", "2");
    const later = onMain();
    git("checkout", "-q", "branch");
    expect(git("rev-parse", "HEAD")).toBe(cancelled);
    expect(greenOnMain(dir, () => [later])).toBeNull();
  });

  it("is none when no run is green, without origin/main, on another Node major version or on packages that are not the lockfile's", () => {
    expect(greenOnMain(dir, () => [])).toBeNull();
    put(INSTALLED_LOCK, "lock 0");
    expect(greenOnMain(dir, () => [first])).toBeNull();
    put(INSTALLED_LOCK, "lock 1");
    put(".github/actions/install/action.yml", "with:\n  node-version: 1\n");
    expect(greenOnMain(dir, () => [first])).toBeNull();
    put(".github/actions/install/action.yml", `with:\n  node-version: ${NODE_MAJOR}\n`);
    expect(greenOnMain(dir, () => [first])).toBe(first);
    git("update-ref", "-d", "refs/remotes/origin/main");
    expect(greenOnMain(dir, () => [first])).toBeNull();
  });
});

// `inputHash` keeps one hash per folder and process, so each test plans on the tree it was given.
describe("the skip on main's word", () => {
  it("skips every game file, says which commit CI played, and writes the stamp so the next run asks nobody", () => {
    const plan = plannedSkip(dir, PLAIN, () => [first]);
    expect(plan.files).toEqual([SMOKE, GAME]);
    expect(plan.line).toContain(first.slice(0, 10));
    const ask = vi.fn(() => []);
    expect(plannedSkip(dir, PLAIN, ask).files).toEqual([SMOKE, GAME]);
    expect(ask).not.toHaveBeenCalled();
  });

  it("plays a game file that failed here under the same inputs, though CI passed it", () => {
    plannedSkip(dir, PLAIN, () => [first]);
    const hash = readStamp(dir)?.hash ?? "";
    writeStamp(dir, nextStamp(null, hash, [], [GAME]));
    expect(plannedSkip(dir, PLAIN, () => [first]).files).toEqual([SMOKE]);
    expect(readStamp(dir)?.failed).toEqual([GAME]);
  });

  it("asks nobody in CI, under --all-games or for a run that names its files", () => {
    const ask = vi.fn(() => [first]);
    for (const facts of [{ ...PLAIN, env: { CI: "true" } }, { ...PLAIN, env: { TEST_ALL_GAMES: "1" } }, { ...PLAIN, argv: [...PLAIN.argv, GAME] }]) expect(plannedSkip(dir, facts, ask)).toEqual({ files: [], line: null });
    expect(ask).not.toHaveBeenCalled();
  });
});
