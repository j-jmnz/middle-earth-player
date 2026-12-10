// The share card's layout (leaf of src/campaign/feats/share): a feat or a printed achievement, a look and a size in; a list of draw ops in paint
// order out (ground, shadow, badge, lines, text). Pure and plain JSON. The phone, the web and the desktop draw it with Skia; the server's Worker
// draws the same list. `measure` gives real font metrics there and a fake in tests.
import type { ShareFields } from "./fields.ts";
import { layoutDark } from "./layout-dark.ts";
import { layoutLight } from "./layout-light.ts";
import type { Look, Measure, Op, SizeName } from "./ops.ts";

export { CARD_SIZES, LOOKS, LIGHT, DARK, SIZE_NAMES, LOOK_NAMES, type LookSpec } from "./looks.ts";
export type { Align, FontRole, Look, Measure, Op, SizeName } from "./ops.ts";

const PAINT_ORDER: Record<Op["op"], number> = { ground: 0, shadow: 1, badge: 2, line: 3, text: 4 };

export function layoutCard(fields: ShareFields, look: Look, size: SizeName, measure: Measure): Op[] {
  const ops = look === "light" ? layoutLight(fields, size, measure) : layoutDark(fields, size, measure);
  // The pieces are built top to bottom; the list is painted ground, shadow, badge, lines, then text (a stable sort keeps each kind's order).
  return ops.toSorted((a, b) => PAINT_ORDER[a.op] - PAINT_ORDER[b.op]);
}
