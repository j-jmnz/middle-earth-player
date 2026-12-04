import path from "node:path";

import { describe, expect, it } from "vitest";
import type { TestSpecification, Vitest } from "vitest/node";

import { dealByWeight, heavyFirst, heavyIn, weightOf } from "./test-sequencer.ts";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const SLOW = ["scripts/card-smoke/**", "src/play/compiler.test.ts"];

// Real files, so Vitest's own sort can read their sizes: two heavy (a smoke shard and a golden), the rest light.
const FILES = [
  "scripts/tools/test-sequencer.test.ts",
  "scripts/card-smoke/suite-1.test.ts",
  "src/campaign/scenarios/a-shadow-of-the-past/golden.test.ts",
  "src/play/compiler.test.ts",
  "scripts/docs/index.test.ts",
  "src/campaign/fixtures.test.ts",
  "scripts/tools/move.test.ts",
];
const HEAVY = new Set(FILES.slice(1, 4));

const project = { name: "", config: { sequence: { groupOrder: 0 }, isolate: false } };
const specs = FILES.map((file) => ({ moduleId: path.join(ROOT, file), project }) as unknown as TestSpecification);
const fileOf = (spec: TestSpecification) => path.relative(ROOT, spec.moduleId);

// Injected weights, so no real golden is read: the golden is the heaviest, the smoke shard next, the compiler check the lightest heavy file.
const WEIGHTS = new Map([[FILES[2] as string, 9], [FILES[1] as string, 5], [FILES[3] as string, 1]]);
const weigh = (_root: string, file: string) => WEIGHTS.get(file) ?? 0;

function sequencer(timed: ReadonlyMap<string, number>, shard?: { index: number; count: number }) {
  const results = (spec: TestSpecification) => {
    const duration = timed.get(fileOf(spec));
    return duration === undefined ? undefined : { duration, failed: false };
  };
  const ctx = { config: { root: ROOT, shard }, cache: { getTestSpecificationResult: results } } as unknown as Vitest;
  return new (heavyFirst(SLOW, weigh))(ctx);
}

describe("the test sequencer", () => {
  it("runs the slow files and the goldens first when a file has no timing from an earlier run", async () => {
    const order = (await sequencer(new Map()).sort(specs)).map(fileOf);
    expect(order.slice(0, HEAVY.size)).toEqual([FILES[2], FILES[1], FILES[3]]);
    expect(order).toHaveLength(FILES.length);
  });

  it("keeps Vitest's longest-first order when every file has a timing", async () => {
    const timed = new Map(FILES.map((file, at) => [file, at]));
    const order = (await sequencer(timed).sort(specs)).map(fileOf);
    expect(order).toEqual([...FILES].reverse());
  });

  it("puts every file in exactly one shard and deals the heavy ones to every shard", async () => {
    const count = 3;
    const shards = await Promise.all(Array.from({ length: count }, (_, at) => sequencer(new Map(), { index: at + 1, count }).shard(specs)));
    const files = shards.flat().map(fileOf);
    expect(files.toSorted()).toEqual(FILES.toSorted());
    for (const shard of shards) expect(shard.map(fileOf).filter((file) => HEAVY.has(file))).toHaveLength(1);
  });

  it("deals the heavy files by weight, each to the lightest shard so far", () => {
    const heavy = heavyIn(ROOT, SLOW);
    const deal = (index: number, count: number) => dealByWeight(ROOT, specs, heavy, (file) => weigh(ROOT, file), index, count).map(fileOf);
    // 9 to shard 1, 5 to shard 2, then 1 to shard 2 (5 < 9).
    expect(deal(1, 2).filter((file) => HEAVY.has(file))).toEqual([FILES[2]]);
    expect(deal(2, 2).filter((file) => HEAVY.has(file))).toEqual([FILES[1], FILES[3]]);
    const all = [...deal(1, 2), ...deal(2, 2)];
    expect(all.toSorted()).toEqual(FILES.toSorted());
  });

  it("deals every file that is left to exactly one shard when a plain run excluded the heavy files (scripts/tools/test-green.ts)", () => {
    const heavy = heavyIn(ROOT, SLOW);
    const left = specs.filter((spec) => !HEAVY.has(fileOf(spec)));
    for (const count of [1, 3, 8]) {
      const shards = Array.from({ length: count }, (_, at) => dealByWeight(ROOT, left, heavy, (file) => weigh(ROOT, file), at + 1, count).map(fileOf));
      expect(shards.flat().toSorted()).toEqual(left.map(fileOf).toSorted());
    }
  });

  it("makes the same deal on every call and covers the files with more shards than files", () => {
    const heavy = heavyIn(ROOT, SLOW);
    const count = 10;
    const deal = (index: number) => dealByWeight(ROOT, specs, heavy, (file) => weigh(ROOT, file), index, count).map(fileOf);
    const shards = Array.from({ length: count }, (_, at) => deal(at + 1));
    expect(shards.map((_, at) => deal(at + 1))).toEqual(shards);
    expect(shards.flat().toSorted()).toEqual(FILES.toSorted());
  });

  it("weighs a golden by the intents of the golden.json beside it and any other slow file by its kind", () => {
    const golden = weightOf(ROOT, "src/campaign/scenarios/a-shadow-of-the-past/golden.test.ts");
    expect(golden).toBeGreaterThan(0);
    expect(weightOf(ROOT, "scripts/card-smoke/encounter-sweep-1.test.ts")).toBeGreaterThan(weightOf(ROOT, "scripts/card-smoke/suite-1.test.ts"));
    expect(weightOf(ROOT, "src/play/compiler.test.ts")).toBeGreaterThan(0);
  });
});
