// No text of the chrome is written under 11 points at any UI scale (docs/design-system.md, Type): a size written by hand that Small would
// take under the floor goes through `textSize` (src/ui/ui-scale.ts), as a target goes through `touch`. The table's canvas draws with
// Skia fonts, not with a `fontSize` style, and is not read here.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { TEXT_FLOOR, UI_SCALES } from "../../src/ui/ui-scale.ts";
import { ROOT, tracked } from "./tracked.ts";

const SMALLEST = Math.min(...Object.values(UI_SCALES));
const SIZE = /fontSize: *([0-9.]+)(?: *\* *[A-Za-z.]+)?\b/g;

/** The sizes written in `source` that some UI scale draws under the floor. */
function tooSmall(source: string): string[] {
  return [...source.matchAll(SIZE)].filter((match) => Number(match[1]) * (match[0].includes("*") ? SMALLEST : 1) < TEXT_FLOOR).map((match) => match[0]);
}

describe("the text floor", () => {
  it("finds a hand-written size that Small takes under 11 points", () => {
    expect(tooSmall("{ fontSize: 12 * s, lineHeight: 15 * s }")).toEqual(["fontSize: 12 * s"]);
    expect(tooSmall("{ fontSize: 10 }")).toEqual(["fontSize: 10"]);
    expect(tooSmall("{ fontSize: 13 * s } { fontSize: 12 } { fontSize: textSize(s, 9) }")).toEqual([]);
  });

  it("holds in every screen, table view and shared component", () => {
    const files = tracked(["src"]).filter((file) => file.endsWith(".tsx") && !file.includes(".native."));
    const found = files.flatMap((file) => tooSmall(readFileSync(path.join(ROOT, file), "utf8")).map((size) => `${file}: ${size}`));
    expect(files.length).toBeGreaterThan(100);
    expect(found).toEqual([]);
  });
});
