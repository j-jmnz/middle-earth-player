// Sphere totals on the canvas (sphere-tally.ts says what it sums and where it stands): a strip over the room above the shown seat's
// deck and discard pile, each sphere as its glyph in the sphere's colour and its total in bone, so the shape tells the sphere and the
// colour only adds to it (docs/design-system-table.md, Sphere totals).
import { Group, RoundedRect, Text, type SkFont } from "@shopify/react-native-skia";

import type { Rect } from "../layout/layout.ts";
import type { TableTokens } from "../../ui/tokens.ts";
import { CanvasIcon, stripOf } from "./pieces.native.tsx";
import { sphereRing } from "./table-canvas-views.ts";
import type { TallyEntry } from "./sphere-tally.ts";

// At Medium: the room between a glyph and its number, and between two spheres.
const GLYPH_GAP = 2;
const ENTRY_GAP = 8;

export function SphereTally({ box, entries, font, t, s }: { box: Rect; entries: readonly TallyEntry[]; font: SkFont; t: TableTokens; s: number }) {
  if (entries.length === 0) return null;
  const glyph = box.h * 0.75;
  const widths = entries.map((entry) => glyph + GLYPH_GAP * s + font.getTextWidth(String(entry.resources)));
  const total = widths.reduce((sum, width) => sum + width, 0) + ENTRY_GAP * s * (entries.length - 1);
  // The numbers sit on the glyphs' baseline: the glyph's foot, less a point so the digits look centred beside it.
  const glyphY = box.y + (box.h - glyph) / 2;
  const baseline = glyphY + glyph - 0.5 * s;
  const placed = placeEntries(entries, widths, box.x + Math.max(0, (box.w - total) / 2), ENTRY_GAP * s);
  return (
    <Group>
      <RoundedRect x={box.x} y={box.y} width={box.w} height={box.h} r={box.h / 2} color={stripOf(t)} />
      {placed.map(({ entry, at }) => (
        <Group key={entry.sphere}>
          <CanvasIcon name={entry.glyph} x={at} y={glyphY} size={glyph} color={sphereRing(entry.sphere, t) ?? t.muted} />
          <Text x={at + glyph + GLYPH_GAP * s} y={baseline} text={String(entry.resources)} font={font} color={t.bone} />
        </Group>
      ))}
    </Group>
  );
}

// Each entry's left edge, from the row's start, one after the other.
function placeEntries(entries: readonly TallyEntry[], widths: readonly number[], start: number, gap: number): { entry: TallyEntry; at: number }[] {
  const placed: { entry: TallyEntry; at: number }[] = [];
  let x = start;
  for (const [index, entry] of entries.entries()) {
    placed.push({ entry, at: x });
    x += widths[index] + gap;
  }
  return placed;
}
