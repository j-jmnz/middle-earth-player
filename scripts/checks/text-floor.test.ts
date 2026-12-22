// No text of the chrome is written under 11 points at any UI scale (docs/design-system.md, Type): a size written by hand that Small would
// take under the floor goes through `textSize` (src/ui/ui-scale.ts), as a target goes through `touch`. Every number of the size's expression
// is read, a ternary's two included; a size held in a name is not (`pnpm test small` reads what the fitted screens draw). The table's
// canvas draws with Skia fonts, not with a `fontSize` style, and is not read here.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { TEXT_FLOOR, UI_SCALES } from "../../src/ui/ui-scale.ts";
import { ROOT, tracked } from "./tracked.ts";

const SMALLEST = Math.min(...Object.values(UI_SCALES));
// A size's expression: up to the comma or the brace that ends it, with one level of brackets inside it.
const SIZE = /fontSize: *((?:\([^()]*\)|[^,(){}])+)/g;
// A number that is a size: not a factor after a `*`, nor a part of a name or of a comparison.
const NUMBER = /(?<![\w.]|[*/<>=] *)\d+(?:\.\d+)?/g;

/** The sizes written in `source` that some UI scale draws under the floor. */
function tooSmall(source: string): string[] {
  return [...source.matchAll(SIZE)]
    .map((match) => match[1]!.trim())
    .filter((size) => (size.replace(/textSize\([^()]*\)/g, "").match(NUMBER) ?? []).some((number) => Number(number) * (size.includes("*") ? SMALLEST : 1) < TEXT_FLOOR))
    .map((size) => `fontSize: ${size}`);
}

describe("the text floor", () => {
  it("finds a hand-written size that Small takes under 11 points", () => {
    expect(tooSmall("{ fontSize: 12 * s, lineHeight: 15 * s }")).toEqual(["fontSize: 12 * s"]);
    expect(tooSmall("{ fontSize: 10 }")).toEqual(["fontSize: 10"]);
    expect(tooSmall("{ fontSize: (shown == null ? 20 : 12) * s, color }")).toEqual(["fontSize: (shown == null ? 20 : 12) * s"]);
    expect(tooSmall("{ fontSize: count > 3 ? 20 * s : textSize(s, 12) } { fontSize: big * 0.8 * s }")).toEqual([]);
    expect(tooSmall("{ fontSize: 13 * s } { fontSize: 12 } { fontSize: textSize(s, 9) }")).toEqual([]);
  });

  it("holds in every screen, table view and shared component", () => {
    const files = tracked(["src"]).filter((file) => /\.tsx?$/.test(file) && !/\.(native|test)\./.test(file));
    const found = files.flatMap((file) => tooSmall(readFileSync(path.join(ROOT, file), "utf8")).map((size) => `${file}: ${size}`));
    expect(files.length).toBeGreaterThan(100);
    expect(found).toEqual([]);
  });
});
