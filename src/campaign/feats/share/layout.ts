// The share card's layout (leaf of src/campaign/feats/share): a feat, a printed achievement, a game or a family, a look and a size in; a list of draw ops in paint
// order out (ground, shadow, badge, lines, text). Pure and plain JSON. The phone, the web and the desktop draw it with Skia; the server's Worker
// draws the same list. `measure` gives real font metrics there and a fake in tests.
import type { ShareCard } from "./card-fields.ts";
import { layoutDark } from "./layout-dark.ts";
import { layoutFamily } from "./layout-family.ts";
import { layoutGameDark } from "./layout-game-dark.ts";
import { layoutGameLight } from "./layout-game-light.ts";
import { layoutLight } from "./layout-light.ts";
import type { Look, Measure, Op, SizeName } from "./ops.ts";

export { CARD_SIZES, LOOKS, LIGHT, DARK, DIMMED_ALPHA, SIZE_NAMES, LOOK_NAMES, type LookSpec } from "./looks.ts";
export type { ShareCard } from "./card-fields.ts";
export type { Align, FontRole, Look, Measure, Op, SizeName } from "./ops.ts";

const PAINT_ORDER: Record<Op["op"], number> = { ground: 0, shadow: 1, badge: 2, line: 3, text: 4 };

function layoutOf(card: ShareCard, look: Look, size: SizeName, measure: Measure): Op[] {
  if (card.kind === "family") return layoutFamily(card, look, size, measure);
  if (card.kind === "game") return look === "light" ? layoutGameLight(card, size, measure) : layoutGameDark(card, size, measure);
  return look === "light" ? layoutLight(card, size, measure) : layoutDark(card, size, measure);
}

export function layoutCard(card: ShareCard, look: Look, size: SizeName, measure: Measure): Op[] {
  const ops = layoutOf(card, look, size, measure);
  // The pieces are built top to bottom; the list is painted ground, shadow, badge, lines, then text (a stable sort keeps each kind's order).
  // A copy sorted in place, not `toSorted`: the phone's JavaScript engine (Hermes) may not have the ES2023 array methods, and the call then throws on the phone only.
  return [...ops].sort((a, b) => PAINT_ORDER[a.op] - PAINT_ORDER[b.op]);
}
