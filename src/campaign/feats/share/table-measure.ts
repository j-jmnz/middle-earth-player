// The card's text measure from the advance table (leaf of src/campaign/feats/share): the width of a line as the phone's Skia drawing sets it, one glyph at a time with no kerning, each glyph
// advanced by its width plus the letter spacing, the spacing counted after the last glyph too. The bot's Worker uses it, since it has no font parser; a test holds it to the typefaces.
import { ADVANCES, type FontAdvances } from "./advances.generated.ts";
import type { FontRole, Measure } from "./ops.ts";

/** A measure over a table of advances: a code point the typeface lacks takes the advance of its missing-glyph box, as Skia gives glyph 0. */
export function tableMeasure(table: Readonly<Record<string, FontAdvances>> = ADVANCES): Measure {
  return (text, role, sizePx, letterSpacingPx) => {
    const font = table[role];
    if (!font) throw new Error(`The advance table has no typeface for ${role}`);
    let width = 0;
    for (const char of text) width += ((font.advances[char.codePointAt(0) ?? 0] ?? font.notdef) * sizePx) / font.unitsPerEm + letterSpacingPx;
    return width;
  };
}

/** The x of the left edge of each glyph of a line set from x 0, in the same advances: the bot gives them to its SVG text so the drawing places every glyph where the phone does. */
export function glyphOffsets(text: string, role: FontRole, sizePx: number, letterSpacingPx: number, table: Readonly<Record<string, FontAdvances>> = ADVANCES): number[] {
  const font = table[role];
  if (!font) throw new Error(`The advance table has no typeface for ${role}`);
  const offsets: number[] = [];
  let x = 0;
  for (const char of text) {
    offsets.push(x);
    x += ((font.advances[char.codePointAt(0) ?? 0] ?? font.notdef) * sizePx) / font.unitsPerEm + letterSpacingPx;
  }
  return offsets;
}
