// The catalogue of the first set of feats (docs/plans/achievements-and-feats.md, The catalogue and the judge): its fields hold together, every condition is read in the game's words,
// and no condition reads a date or names what a feat unlocks. No game is played.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { FEATS, TIERS } from "./catalogue.ts";
import type { Check, Condition } from "./conditions.ts";
import { renderFeat } from "./render.ts";

const ROOT = path.resolve(import.meta.dirname, "../../..");

describe("the catalogue", () => {
  it("has a unique id and a unique name for each feat", () => {
    expect(new Set(FEATS.map((feat) => feat.id)).size).toBe(FEATS.length);
    const names = FEATS.map((feat) => feat.name.toLowerCase());
    expect(names.filter((name, at) => names.indexOf(name) !== at)).toEqual([]);
  });

  it("keeps the first set to its seven tiers, in the screen's order", () => {
    expect([...new Set(FEATS.map((feat) => feat.tier))]).toEqual([...TIERS]);
    expect(FEATS.every((feat) => feat.set === "first")).toBe(true);
  });

  it("has a picture for each feat", () => {
    expect(FEATS.filter((feat) => feat.picture !== `assets/images/feats/${feat.id}.png` || !existsSync(path.join(ROOT, feat.picture))).map((feat) => feat.id)).toEqual([]);
  });

  it("gives no feat the name of a printed achievement", () => {
    // The names of the Ered Mithrin and Dream-chaser booklets' lists, read from their rules text in data/rules until the lists are built from data (a later section reads them from there): "☐ Name: text".
    const printed = new Set<string>();
    for (const box of ["emce", "dcce"]) for (const match of readFileSync(path.join(ROOT, "data/rules", `${box}.md`), "utf8").matchAll(/☐ ([^:\n]{3,60}):/g)) printed.add(simple(match[1] ?? ""));
    expect(printed.size).toBeGreaterThan(30);
    expect(FEATS.filter((feat) => printed.has(simple(feat.name))).map((feat) => feat.name)).toEqual([]);
  });

  it("prints each condition as the English of its description", () => {
    expect(FEATS.filter((feat) => renderFeat(feat) !== feat.description).map((feat) => `${feat.id}: ${renderFeat(feat)}`)).toEqual([]);
  });

  it("holds each description to two lines at the body size on a narrow phone", () => {
    const fits = lineFitter();
    expect(FEATS.filter((feat) => fits(feat.description) > 2).map((feat) => feat.id)).toEqual([]);
  });

  it("states a multiplier only where the condition counts", () => {
    for (const feat of FEATS) {
      const counts = feat.condition.form === "count" || feat.condition.form === "destroy";
      if (!counts) expect(feat.multiplier, feat.id).toBe(1);
      else expect(feat.multiplier, feat.id).toBeGreaterThan(0);
    }
  });

  it("counts repetition only in A Hundred Victories and the Slayer family", () => {
    const repeats = FEATS.filter((feat) => {
      const condition = feat.condition;
      return condition.form === "destroy" || (condition.form === "count" && condition.of === "runs");
    }).map((feat) => feat.id);
    expect(repeats.sort()).toEqual([...FEATS.filter((feat) => feat.tier === "slayer" && feat.condition.form === "destroy").map((feat) => feat.id), "a-hundred-victories"].sort());
  });

  it("reads no date or time and names nothing a feat unlocks", () => {
    const text = JSON.stringify(FEATS.map((feat) => feat.condition));
    expect(text).not.toMatch(/endedAt|startedAt|activeMs|date|time|day|week|month|year|streak|unlock|reward|grant/i);
    const judge = ["judge.ts", "run-checks.ts"].map((file) => readFileSync(path.join(ROOT, "src/campaign/feats", file), "utf8").replace(/\/\/.*$/gm, "")).join("\n");
    expect(judge).not.toMatch(/endedAt|startedAt|activeMs|Date\b|Date\.now|performance\.now/);
  });

  it("names printed traits and heroes the card data has", () => {
    const cards = cardsOf();
    const heroTraits = new Set(cards.flatMap((card) => (card.type === "hero" ? card.traits : [])));
    const enemyTraits = new Set(cards.flatMap((card) => (card.type === "enemy" ? card.traits : [])));
    const heroNames = new Set(cards.flatMap((card) => (card.type === "hero" ? [card.name] : [])));
    const missing: string[] = [];
    for (const feat of FEATS) {
      for (const check of checksOf(feat.condition)) {
        if (check.check === "heroesOnlyTrait" && !heroTraits.has(check.trait)) missing.push(`${feat.id}: ${check.trait}`);
        if (check.check === "endTrait" && !enemyTraits.has(check.trait)) missing.push(`${feat.id}: ${check.trait}`);
        if (check.check === "heroesNamed") for (const name of check.names) if (!heroNames.has(name)) missing.push(`${feat.id}: ${name}`);
        if (check.check === "heroesOnlySphere" && !cards.some((card) => card.type === "hero" && card.sphere === check.sphere)) missing.push(`${feat.id}: ${check.sphere}`);
      }
      if (feat.condition.form === "destroy" && !enemyTraits.has(feat.condition.trait)) missing.push(`${feat.id}: ${feat.condition.trait}`);
    }
    expect(missing).toEqual([]);
  });
});

const simple = (name: string): string => name.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, " ").trim();

function checksOf(condition: Condition): readonly Check[] {
  return condition.form === "run" || condition.form === "count" ? condition.checks : [];
}

type Card = { type: string; name: string; sphere: string | null; traits: string[] };

function cardsOf(): Card[] {
  const dir = path.join(ROOT, "data/cards");
  return readdirSync(dir).filter((file) => file.endsWith(".json") && !file.startsWith("prebuilt")).flatMap((file) => {
    const read: unknown = JSON.parse(readFileSync(path.join(dir, file), "utf8"));
    return Array.isArray(read) ? (read as Card[]).filter((card) => typeof card?.type === "string" && Array.isArray(card.traits)) : [];
  });
}

// The lines a description takes. A description sits under the feat's name in a row the width of a narrow phone (320 pt less 16 pt of margin on each side) at the body size
// (15 pt, `docs/design-system.md`, Type) of the default text size; words are broken as React Native breaks them, at spaces. The width of each letter is Barlow Semi Condensed
// Regular's own advance (assets/fonts), read from the font file's cmap and hmtx tables, so the budget is a measure and not a guess. A larger text size or UI scale makes any
// two-line text longer, the longest description (34 ems) included: the screen's rows grow with their words there (docs/design-system.md, Type), so the test holds the
// default size, where the room is the design's.
const BODY_PT = 15;
const LINE_PT = 320 - 2 * 16;

function lineFitter(): (text: string) => number {
  const font = readFileSync(path.join(ROOT, "assets/fonts/BarlowSemiCondensed-Regular.ttf"));
  const view = new DataView(font.buffer, font.byteOffset, font.byteLength);
  const tables = new Map<string, number>();
  for (let i = 0; i < view.getUint16(4); i += 1) tables.set(font.toString("latin1", 12 + 16 * i, 16 + 16 * i), view.getUint32(20 + 16 * i));
  const at = (name: string): number => tables.get(name) ?? 0;
  const unitsPerEm = view.getUint16(at("head") + 18);
  const metrics = view.getUint16(at("hhea") + 34);
  const cmap = at("cmap");
  let format4 = 0;
  for (let i = 0; i < view.getUint16(cmap + 2); i += 1) {
    const sub = cmap + view.getUint32(cmap + 4 + 8 * i + 4);
    if (view.getUint16(sub) === 4) format4 = sub;
  }
  const segments = view.getUint16(format4 + 6) / 2;
  const glyphOf = (code: number): number => {
    for (let i = 0; i < segments; i += 1) {
      const end = view.getUint16(format4 + 14 + 2 * i);
      const start = view.getUint16(format4 + 16 + 2 * segments + 2 * i);
      if (code < start || code > end) continue;
      const delta = view.getInt16(format4 + 16 + 4 * segments + 2 * i);
      const rangeAt = format4 + 16 + 6 * segments + 2 * i;
      const range = view.getUint16(rangeAt);
      if (range === 0) return (code + delta) & 0xffff;
      const glyph = view.getUint16(rangeAt + range + 2 * (code - start));
      return glyph === 0 ? 0 : (glyph + delta) & 0xffff;
    }
    return 0;
  };
  const advance = (code: number): number => (view.getUint16(at("hmtx") + 4 * Math.min(glyphOf(code), metrics - 1)) / unitsPerEm) * BODY_PT;
  const width = (text: string): number => [...text].reduce((sum, letter) => sum + advance(letter.codePointAt(0) ?? 32), 0);
  return (text) => {
    let lines = 1;
    let used = 0;
    const space = width(" ");
    for (const word of text.split(" ")) {
      const next = width(word);
      if (used > 0 && used + space + next > LINE_PT) {
        lines += 1;
        used = next;
      } else used += (used > 0 ? space : 0) + next;
    }
    return lines;
  };
}
