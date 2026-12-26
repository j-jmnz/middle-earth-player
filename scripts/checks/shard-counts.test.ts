import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { ROOT } from "./tracked.ts";

// A sharded set of slow files (`<name>-1.test.ts` .. `<name>-N.test.ts`, each one call of the set's shard function) covers its work only when the files are
// exactly the N its constant names and each calls the function with its own number. A constant raised without a new file, or a file called with another
// shard's number, leaves part of the work unplayed and every test green. The constants are read from the helper's source, so the check runs none of the work.

type Sharded = { constant: string; helper: string; dir: string; name: string; call: string };

const SETS: readonly Sharded[] = [
  { constant: "STANDALONE_SHARDS", helper: "test/shards/fixture-shards.ts", dir: "src/campaign", name: "fixtures-standalone", call: "standaloneShard" },
  { constant: "NIGHTMARE_SHARDS", helper: "test/shards/nightmare-shards.ts", dir: "src/campaign", name: "nightmare-games", call: "nightmareShard" },
  { constant: "SMOKE_SHARDS", helper: "scripts/card-smoke/suite.ts", dir: "scripts/card-smoke", name: "suite", call: "smokeShard" },
  { constant: "SWEEP_SHARDS", helper: "scripts/card-smoke/encounter-sweep.ts", dir: "scripts/card-smoke", name: "encounter-sweep", call: "encounterShard" },
  { constant: "COMPILER_SHARDS", helper: "test/shards/compiler-shards.ts", dir: "src/play", name: "compiler", call: "compilerShard" },
];

const read = (file: string): string => readFileSync(path.join(ROOT, file), "utf8");

describe("the shard counts", () => {
  it.each(SETS)("$constant names the $name-<n>.test.ts files, and each calls $call with its own number", ({ constant, helper, dir, name, call }) => {
    const count = Number(new RegExp(`export const ${constant} = (\\d+);`).exec(read(helper))?.[1]);
    expect(count, `${helper} exports ${constant} as a number literal`).toBeGreaterThan(0);
    const pattern = new RegExp(`^${name}-(\\d+)\\.test\\.ts$`);
    const numbers = readdirSync(path.join(ROOT, dir)).flatMap((file) => pattern.exec(file)?.[1] ?? []).map(Number).sort((a, b) => a - b);
    expect(numbers, `${dir}/${name}-<n>.test.ts must be exactly 1..${count}`).toEqual(Array.from({ length: count }, (_, at) => at + 1));
    for (const number of numbers) {
      const file = `${dir}/${name}-${number}.test.ts`;
      expect([...read(file).matchAll(new RegExp(`\\b${call}\\((\\d+)\\)`, "g"))].map((match) => Number(match[1])), `${file} calls ${call}(${number}) once`).toEqual([number]);
    }
  });
});
