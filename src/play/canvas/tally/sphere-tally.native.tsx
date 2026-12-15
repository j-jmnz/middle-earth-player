// Sphere totals on the canvas (sphere-tally.ts says what it sums and where it stands): a strip over the room above the shown seat's
// deck and discard pile, each sphere as its glyph in the sphere's colour and its total in bone, so the shape tells the sphere and the
// colour only adds to it (docs/design-system-table.md, Sphere totals).
import { Group, RoundedRect, Text, vec, type SkFont } from "@shopify/react-native-skia";

import type { Rect } from "../../layout/layout.ts";
import type { TableTokens } from "../../../ui/tokens.ts";
import { CanvasIcon, stripOf } from "../pieces.native.tsx";
import { sphereRing } from "../table-canvas-views.ts";
import { tallyRow, type TallyEntry } from "./sphere-tally.ts";

// At Medium: the room between a glyph and its number, between two spheres, and at each end of the strip.
const GLYPH_GAP = 2;
const ENTRY_GAP = 8;
const END_GAP = 2;

export function SphereTally({ box, entries, font, t, s }: { box: Rect; entries: readonly TallyEntry[]; font: SkFont; t: TableTokens; s: number }) {
  if (entries.length === 0) return null;
  const glyph = box.h * 0.75;
  const widths = entries.map((entry) => glyph + GLYPH_GAP * s + font.getTextWidth(String(entry.resources)));
  const row = tallyRow(widths, box, ENTRY_GAP * s, END_GAP * s);
  const glyphY = box.y + (box.h - glyph) / 2;
  // The numbers sit on the glyphs' foot, less half a point so the digits look centred beside them.
  const baseline = glyphY + glyph - 0.5 * s;
  return (
    <Group>
      <RoundedRect x={box.x} y={box.y} width={box.w} height={box.h} r={box.h / 2} color={stripOf(t)} />
      <Group transform={[{ scale: row.scale }]} origin={vec(row.lefts[0], box.y + box.h / 2)}>
        {entries.map((entry, index) => (
          <Group key={entry.sphere}>
            <CanvasIcon name={entry.glyph} x={row.lefts[index]} y={glyphY} size={glyph} color={sphereRing(entry.sphere, t) ?? t.muted} />
            <Text x={row.lefts[index] + glyph + GLYPH_GAP * s} y={baseline} text={String(entry.resources)} font={font} color={t.bone} />
          </Group>
        ))}
      </Group>
    </Group>
  );
}
