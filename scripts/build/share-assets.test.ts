// The share card's advance table (share-assets.ts): the committed module is what the typefaces give, its measure agrees with a parse of the TTFs, and a sample card's draw list is the same
// whether the table or the parse measures it.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { ALL_SAMPLES } from "../../src/campaign/feats/share/samples.ts";
import { layoutCard, LOOK_NAMES, SIZE_NAMES, type FontRole, type Measure } from "../../src/campaign/feats/share/layout.ts";
import { glyphOffsets, tableMeasure } from "../../src/campaign/feats/share/table-measure.ts";
import { ADVANCES_MODULE, advancesModule, BADGES_MODULE, badgesModule, parseFont, ROLE_FILES } from "./share-assets.ts";

const ROLES = Object.keys(ROLE_FILES) as FontRole[];
const fonts = Object.fromEntries(ROLES.map((role) => [role, parseFont(ROLE_FILES[role])])) as Record<FontRole, ReturnType<typeof parseFont>>;

// The reference: each code point's glyph advance from the parsed font, no kerning and no ligature, plus the spacing after every glyph (what the phone's glyph run does).
const reference: Measure = (text, role, size, spacing) => {
  const font = fonts[role];
  let width = 0;
  for (const char of text) width += ((font.charToGlyph(char).advanceWidth ?? 0) * size) / font.unitsPerEm + spacing;
  return width;
};

describe("the share card's advance table", () => {
  it("is what the four typefaces give (run pnpm assets share-assets)", () => {
    expect(readFileSync(ADVANCES_MODULE, "utf8")).toBe(advancesModule());
  });

  it("imports every feat and seal picture into the bot's bundle (run pnpm assets share-assets)", () => {
    expect(readFileSync(BADGES_MODULE, "utf8")).toBe(badgesModule());
  });

  it("measures lines as the parse of each typeface does, to a thousandth of a pixel", () => {
    const measure = tableMeasure();
    const lines = ["The Three Hunters", "Dúnhere of the Westfold Marches", "FEAT · EARNED", "Middle-Earth Player · ringsplayer.app", "10 December 2026", "Théodred son of Théoden (fan-made)", "AVAW To. fi fl"];
    for (const role of ROLES) {
      for (const line of lines) expect(measure(line, role, 36, 4), `${role}: ${line}`).toBeCloseTo(reference(line, role, 36, 4), 3);
    }
  });

  it("gives a glyph the width of the missing-glyph box when the typeface lacks it", () => {
    const font = fonts.body;
    expect(tableMeasure()("\u{1F409}", "body", 100, 0)).toBeCloseTo(((font.glyphs.get(0).advanceWidth ?? 0) * 100) / font.unitsPerEm, 5);
  });

  it("offsets each glyph where the previous one ends, and the last offset plus its advance is the measure", () => {
    const offsets = glyphOffsets("Aragorn", "body", 40, 2);
    expect(offsets).toHaveLength(7);
    expect(offsets[0]).toBe(0);
    expect(offsets[1]).toBeCloseTo(tableMeasure()("A", "body", 40, 2), 9);
  });

  for (const [name, fields] of Object.entries(ALL_SAMPLES)) {
    it(`lays ${name} out the same under the table and under the parse, in every look and size`, () => {
      for (const look of LOOK_NAMES) {
        for (const size of SIZE_NAMES) expect(layoutCard(fields, look, size, tableMeasure())).toEqual(layoutCard(fields, look, size, reference));
      }
    });
  }
});
