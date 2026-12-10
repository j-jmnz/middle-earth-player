// How the share card sets a line of text: one glyph at a time, each advanced by its width plus the letter spacing. Measure and paint both read `glyphRun`, so a line is
// measured the way it is drawn. Like a canvas line with a letter spacing, the run's width counts the spacing after the last glyph too. No kerning, as Skia's own drawText.
import type { SkFont, SkPoint } from "@shopify/react-native-skia";

import type { Align } from "../../../campaign/feats/share/layout.ts";

export type GlyphRun = { ids: number[]; positions: SkPoint[]; width: number };

/** The glyphs of `text` in `font`, laid out from x 0 on the baseline 0. */
export function glyphRun(font: SkFont, text: string, letterSpacing: number): GlyphRun {
  const ids = font.getGlyphIDs(text);
  const widths = font.getGlyphWidths(ids);
  const positions: SkPoint[] = [];
  let x = 0;
  for (let i = 0; i < ids.length; i += 1) {
    positions.push({ x, y: 0 });
    x += (widths[i] ?? 0) + letterSpacing;
  }
  return { ids, positions, width: x };
}

/** The left edge of a run of `width` set at `x` with an alignment. */
export function leftEdge(x: number, width: number, align: Align): number {
  if (align === "centre") return x - width / 2;
  return align === "right" ? x - width : x;
}
