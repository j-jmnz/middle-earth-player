// Rules: docs/architecture.md (Engine). Two devices that reduce the same log reach the same state, so `src/rules` and `src/effects` use nothing that differs between
// JavaScript engines or between runs: locale-aware sorting and formatting, the clock and `Math.random` (the seed is the only chance). The orders in
// `src/rules/core/compare.ts` are checked against `localeCompare` here, on real titles and generated ids.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { compareIds, compareText, compareTitles } from "../../src/rules/core/compare.ts";
import { loadCards } from "../data/load-cards.ts";

const BANNED = [/\blocaleCompare\b/, /\bIntl\b/, /\btoLocale\w*/, /\bDate\.now\b/, /\bnew Date\b/, /\bperformance\.now\b/, /\bMath\.random\b/];

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

const stripComments = (text: string): string => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

describe("engine determinism", () => {
  it("src/rules, src/effects and src/catalog use no locale, clock or Math.random", () => {
    const found: string[] = [];
    for (const file of [...sources("src/rules"), ...sources("src/effects"), ...sources("src/catalog")]) {
      const text = stripComments(readFileSync(file, "utf8"));
      for (const pattern of BANNED) if (pattern.test(text)) found.push(`${file}: ${pattern.source}`);
    }
    expect(found).toEqual([]);
  });

  it("compareIds gives the numeric order localeCompare gave", () => {
    const ids = ["i0", "i1", "i9", "i10", "i11", "i100", "i099", "i2", "i20", "f3", "d0:1", "d10:2", "i", "i1a", "i01"];
    for (const left of ids) for (const right of ids) expect(Math.sign(compareIds(left, right))).toBe(Math.sign(left.localeCompare(right, undefined, { numeric: true })));
  });

  it("compareText gives the order localeCompare gave on ids and codes", () => {
    const words = ["i9", "i10", "i1", "01001", "010010", "100001", "0100"];
    for (const left of words) for (const right of words) expect(compareText(left, right)).toBe(Math.sign(left.localeCompare(right)));
  });

  it("compareTitles gives the order localeCompare gives on every card title", () => {
    const titles = [...new Set(loadCards().map((card) => card.name))];
    // Two total orders on the same distinct titles are the same order when they sort the list the same way.
    expect([...titles].sort(compareTitles)).toEqual([...titles].sort((left, right) => left.localeCompare(right)));
  });
});
