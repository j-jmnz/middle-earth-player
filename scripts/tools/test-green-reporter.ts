import path from "node:path";

import type { Plugin } from "vitest/config";

import { isGameFile } from "./test-game-files.ts";
import { computeInputHash } from "./test-green-inputs.ts";
import { inputHash, nextStamp, readStamp, writeStamp } from "./test-green.ts";

// The silent reporter that writes .cache/test-green.json (scripts/tools/test-green.ts): after a run, the game files that ran and passed join the
// stamp under the hash of the inputs the run started with, and a game file that failed leaves it. It writes nothing for a run with a test-name filter (a
// file that passed with some of its tests left out has not passed), for watch mode, for a run that threw outside a test, when there is no hash, for a run
// that updates snapshots (-u, or GOLDEN_ACCEPT_MOVE: a golden.json written by the run is not the one the next run reads) and when the inputs changed during
// the run (the hash at the end differs from the hash at the start). A CI run writes none: CI plays every game and trusts no stamp.
// A file passes when Vitest reports it passed: a test the file marks `skip` is the file's own choice and the same on the next run.

type TestCase = { result(): { state: string } };
type TestModule = { moduleId: string; state(): string; children: { allTests(): Iterable<TestCase> } };
type Context = { config: { root: string; watch?: boolean; testNamePattern?: unknown; snapshotOptions?: { updateSnapshot?: string } } };

const flagOn = (value: string | undefined): boolean => value !== undefined && value !== "" && value !== "0" && value !== "false";

const repositoryPath = (root: string, moduleId: string): string => path.relative(root, moduleId).split(path.sep).join("/");

export class GreenStampReporter {
  private ctx: Context | undefined;
  private hash: string | null = null;

  onInit(ctx: Context): void {
    this.ctx = ctx;
  }

  onTestRunStart(specifications: readonly { moduleId: string }[]): void {
    const { config } = this.ctx ?? {};
    // A run with no game file has nothing to stamp, so it hashes nothing.
    if (!config || !specifications.some(({ moduleId }) => isGameFile(repositoryPath(config.root, moduleId)))) return;
    // The hash of the inputs as the run starts; the same value the config used to decide what to skip.
    const writes = config.snapshotOptions?.updateSnapshot === "all" || flagOn(process.env.GOLDEN_ACCEPT_MOVE);
    this.hash = config.watch || config.testNamePattern || writes || flagOn(process.env.CI) ? null : inputHash(config.root);
  }

  onTestRunEnd(modules: readonly TestModule[], errors: readonly unknown[], reason: string): void {
    const ctx = this.ctx;
    if (!ctx || this.hash === null || errors.length > 0 || (reason !== "passed" && reason !== "failed")) return;
    const { root } = ctx.config;
    // Fresh, not the memo: a file edited while the run played makes the stamp a claim about inputs nobody ran.
    if (computeInputHash(root) !== this.hash) return;
    const passed: string[] = [];
    const failed: string[] = [];
    for (const module of modules) {
      const file = repositoryPath(root, module.moduleId);
      if (!isGameFile(file)) continue;
      const state = module.state();
      if (state === "failed") failed.push(file);
      else if (state === "passed" && [...module.children.allTests()].every((test) => test.result().state !== "failed")) passed.push(file);
    }
    if (passed.length === 0 && failed.length === 0) return;
    writeStamp(root, nextStamp(readStamp(root), this.hash, passed, failed));
  }
}

/** A Vitest plugin that adds the reporter to every run, whatever `--reporter` says (the reporters are created after this hook runs). */
export function greenStamp(): Plugin {
  return {
    name: "green-stamp",
    configureVitest({ vitest }: { vitest: { config: { reporters: unknown[] } } }) {
      vitest.config.reporters.push(new GreenStampReporter());
    },
  };
}
