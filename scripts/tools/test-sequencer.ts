import fs from "node:fs";
import path from "node:path";

import { BaseSequencer, type TestSpecification } from "vitest/node";

// The order and the shards of a Vitest run (vitest.config.mts, sequence.sequencer). Whole games are what the suite spends its time on
// (.claude/rules/code-standards.md, Test cost), and the files that play them are short: Vitest's own fallback, without timings from
// an earlier run, runs larger files first, so a fresh clone or a CI runner started the card smoke shards and the goldens last and
// waited on them. The heavy files are the slow list and every scenario's golden test.
// - Order: with an earlier run's timings for every file, Vitest's (failed first, then longest first). Otherwise the heavy files
//   first, heaviest first, so the cores share the long games and the short files fill in behind them.
// - Shards (`--shard=<i>/<n>`): the heavy files dealt by weight, heaviest first, each to the shard with the least weight so far; the
//   rest dealt in turn in path order. Every shard computes the same deal from the tree, and every file is in exactly one shard.
//   The deal is always over the full file set. The game files a run skips (scripts/tools/test-green.ts) are dropped after it, so a shard that
//   holds a green stamp and one that does not still deal every other file the same way.
// A weight is the estimated seconds of a file, read from the repository (no timing file): a golden test by the intents in the
// `golden.json` beside it, the card smoke, encounter sweep and compiler shards by the kind of file (their shards hold equal shares), any other
// slow file by a default. The seconds are a CI runner's with its four workers busy: a set split into more shards, or a sweep that plays more, changes its number here.

/** Seconds a golden game spends on one intent. */
export const SECONDS_PER_INTENT = 0.0072;
/** Seconds of one encounter sweep shard (scripts/card-smoke/encounter-sweep-<n>.test.ts). */
export const SWEEP_SHARD_SECONDS = 47;
/** Seconds of one card smoke shard (scripts/card-smoke/suite-<n>.test.ts). */
export const SMOKE_SHARD_SECONDS = 66;
/** Seconds of one React Compiler shard (src/play/compiler-<n>.test.ts). */
export const COMPILER_SHARD_SECONDS = 21;
/** Seconds of any other slow file. */
export const DEFAULT_SLOW_SECONDS = 15;
/** Seconds of a golden test whose golden.json cannot be read. */
const UNREAD_GOLDEN_SECONDS = 20;

export const GOLDEN_FILES = "src/campaign/scenarios/*/golden.test.ts";

export function heavyIn(root: string, slow: readonly string[]): (spec: TestSpecification) => boolean {
  const globs = [...slow, GOLDEN_FILES];
  return (spec) => {
    const file = path.relative(root, spec.moduleId).split(path.sep).join("/");
    return globs.some((glob) => path.matchesGlob(file, glob));
  };
}

/** The intents in a golden.json's rows, or undefined when it cannot be read. */
function goldenIntents(file: string): number | undefined {
  try {
    const rows: unknown = JSON.parse(fs.readFileSync(file, "utf8"));
    if (!Array.isArray(rows)) return undefined;
    return rows.reduce((sum: number, row: { intents?: unknown[] }) => sum + (row.intents?.length ?? 0), 0);
  } catch {
    return undefined;
  }
}

/** A file's estimated seconds, read from the tree. `file` is relative to the root with `/` separators. */
export function weightOf(root: string, file: string): number {
  if (path.matchesGlob(file, GOLDEN_FILES)) {
    const intents = goldenIntents(path.join(root, path.dirname(file), "golden.json"));
    return intents === undefined ? UNREAD_GOLDEN_SECONDS : intents * SECONDS_PER_INTENT;
  }
  if (path.matchesGlob(file, "scripts/card-smoke/encounter-sweep-*.test.ts")) return SWEEP_SHARD_SECONDS;
  if (path.matchesGlob(file, "scripts/card-smoke/suite-*.test.ts")) return SMOKE_SHARD_SECONDS;
  if (path.matchesGlob(file, "src/play/compiler-*.test.ts")) return COMPILER_SHARD_SECONDS;
  return DEFAULT_SLOW_SECONDS;
}

type Weigh = (file: string) => number;

const byModule = (a: TestSpecification, b: TestSpecification) => (a.moduleId < b.moduleId ? -1 : a.moduleId > b.moduleId ? 1 : 0);

/** The heavy specs, heaviest first, ties by path. */
function heaviestFirst(root: string, heavySpecs: TestSpecification[], weigh: Weigh): { spec: TestSpecification; weight: number }[] {
  const weighed = heavySpecs.map((spec) => ({ spec, weight: weigh(path.relative(root, spec.moduleId).split(path.sep).join("/")) }));
  return weighed.sort((a, b) => b.weight - a.weight || byModule(a.spec, b.spec));
}

/** The files of shard `index` (1-based) of `count`: heavy files each to the lightest shard so far, the rest in turn by path. */
export function dealByWeight(root: string, files: TestSpecification[], heavy: (spec: TestSpecification) => boolean, weigh: Weigh, index: number, count: number): TestSpecification[] {
  const sums = Array.from({ length: count }, () => 0);
  const mine: TestSpecification[] = [];
  for (const { spec, weight } of heaviestFirst(root, files.filter(heavy), weigh)) {
    // The first lightest shard: ties go to the lowest index.
    const at = sums.indexOf(Math.min(...sums));
    sums[at] = (sums[at] ?? 0) + weight;
    if (at === index - 1) mine.push(spec);
  }
  const rest = files.filter((spec) => !heavy(spec)).sort(byModule);
  return [...mine, ...rest.filter((_, at) => at % count === index - 1)];
}

/** The files of shard `index` of `count` that run: the deal over every file, less the specs of the files in `skipped` (repository paths). */
export function dealAndSkip(root: string, files: TestSpecification[], heavy: (spec: TestSpecification) => boolean, weigh: Weigh, index: number, count: number, skipped: readonly string[]): TestSpecification[] {
  const dealt = dealByWeight(root, files, heavy, weigh, index, count);
  if (skipped.length === 0) return dealt;
  const out = new Set(skipped);
  return dealt.filter((spec) => !out.has(path.relative(root, spec.moduleId).split(path.sep).join("/")));
}

/**
 * A sequencer class for vitest.config.mts that runs and shards the `slow` files (globs from the root) and the goldens first. `skipped` names the game
 * files a sharded run leaves out; the config does not exclude them for a shard (Vitest would then deal a shorter list).
 */
export function heavyFirst(slow: readonly string[], weigh?: (root: string, file: string) => number, skipped?: () => readonly string[]): typeof BaseSequencer {
  return class HeavyFirstSequencer extends BaseSequencer {
    override async sort(files: TestSpecification[]): Promise<TestSpecification[]> {
      const sorted = await super.sort(files);
      const timed = files.every((spec) => this.ctx.cache.getTestSpecificationResult(spec) !== undefined);
      if (timed) return sorted;
      const { root } = this.ctx.config;
      const heavy = heavyIn(root, slow);
      const weighed = heaviestFirst(root, sorted.filter(heavy), (file) => (weigh ?? weightOf)(root, file)).map(({ spec }) => spec);
      return [...weighed, ...sorted.filter((spec) => !heavy(spec))];
    }

    override async shard(files: TestSpecification[]): Promise<TestSpecification[]> {
      const { root, shard } = this.ctx.config;
      if (!shard) return files;
      return dealAndSkip(root, files, heavyIn(root, slow), (file) => (weigh ?? weightOf)(root, file), shard.index, shard.count, skipped?.() ?? []);
    }
  };
}
