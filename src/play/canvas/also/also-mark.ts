// Rules: rr.engaged, rr.explored (data/rules/entries.json); ledger line 307081:A:1.
// Where the marks of a location that is also an enemy stand on its card (docs/design-system-table.md, Cards): its progress strip, its Attack, Defense and engagement cost pill, and the pill and chip clear of
// each other. Only that card asks: every other card keeps its own places (under-mark.ts, table-canvas-views.ts). Pure, so a test reads it.
import type { Rect } from "../../layout/layout.ts";

import { TOKEN } from "../token-spots.ts";
import { STRIP, stripCountBox } from "../under-mark.ts";

/** The strip's text ("3 / 10", or "3/10" when `tight`) centred on `x` at size `k`; `token`: the progress token stays at the strip's right end; `bare`: the held count beside the text is its number alone, with no glyph. */
export type AlsoStrip = { tight: boolean; x: number; k: number; token: boolean; bare: boolean };

/**
 * The strip of a location that is also an enemy, so that its text never leaves its card. `spaced` and `tight` are the two texts' widths, `count` the held count's (null when none stands in the strip's row),
 * `progress` whether the card holds progress, `resources` whether a token stands at the strip's left. With a held count there is no progress token (the text says the progress). With none, the token stays
 * while a text fits left of it, else it goes and the text takes the card. A text too wide for its room is set smaller.
 */
export function alsoStripPlan({ rect, spaced, tight, count, progress, resources, s }: { rect: Rect; spaced: number; tight: number; count: number | null; progress: boolean; resources: boolean; s: number }): AlsoStrip {
  const left = rect.x + (resources ? (TOKEN + 3) * s : 1 * s);
  const at = (isTight: boolean, end: number, token: boolean, bare: boolean): AlsoStrip => {
    const width = isTight ? tight : spaced;
    const k = Math.min(1, (end - left) / width);
    const half = (width * k) / 2;
    return { tight: isTight, x: Math.max(left + half, Math.min(rect.x + rect.w / 2, end - half)), k, token, bare };
  };
  const fits = (width: number, end: number) => width <= end - left;
  if (count != null) {
    const before = (bare: boolean) => stripCountBox(rect, count, s, null, bare).x - 2 * s;
    if (fits(spaced, before(false))) return at(false, before(false), false, false);
    if (fits(tight, before(false))) return at(true, before(false), false, false);
    return at(true, before(true), false, true);
  }
  if (progress) {
    const end = rect.x + rect.w - (TOKEN + 2) * s;
    if (fits(spaced, end)) return at(false, end, true, false);
    if (fits(tight, end)) return at(true, end, true, false);
  }
  const end = rect.x + rect.w - 1 * s;
  return at(!fits(spaced, end), end, false, false);
}

/** The stat pill's size in points at Medium: its height, its icons, the gap between stats (and its least), and the room at its two ends together. */
export const ALSO_PILL = { height: 13, icon: 9, inner: 1.5, gap: 4, least: 1, ends: 8 } as const;

/**
 * What the Attack, Defense and cost pill holds on a card `cardWidth` wide, given each stat's width (icon and number): the stats from `from` on, `gap` apart, in a pill `width` wide. A card too narrow for them
 * draws them closer, and one too narrow even then holds the last alone, the engagement cost, so that no number stands outside the pill or the card.
 */
export function alsoPillPlan(cardWidth: number, widths: readonly number[], s: number): { from: number; gap: number; width: number } {
  const inner = (from: number, gap: number) => widths.slice(from).reduce((sum, one) => sum + one, 0) + gap * (widths.length - from - 1);
  const wide = ALSO_PILL.gap * s;
  const close = ALSO_PILL.least * s;
  const from = inner(0, close) <= cardWidth ? 0 : widths.length - 1;
  // Closer only by as much as the card asks.
  const spaces = widths.length - from - 1;
  const gap = spaces === 0 ? wide : Math.max(close, Math.min(wide, (cardWidth - inner(from, 0)) / spaces));
  return { from, gap, width: Math.min(cardWidth, inner(from, gap) + ALSO_PILL.ends * s) };
}

// A chip's height (BADGE_H, pieces.native.tsx) and how far above the card's foot it stands when it is lifted: over a progress token.
const CHIP = 15;
const CHIP_LIFT = CHIP + 2 + TOKEN + 2;

/**
 * Where the stat pill's top and the chip's ("Engaged") stand, from the top of a card `height` tall. The pill is low on the card, or higher when a held pill or a chip stands there (`raised`). With a chip the
 * pill stands above it; on a card too short for both, the chip comes down onto the strip.
 */
export function alsoPlaces(height: number, s: number, raised: boolean, chip: boolean): { pill: number; chip: number | null } {
  const pill = raised ? Math.round(height * 0.34) : height - 32 * s;
  if (!chip) return { pill, chip: null };
  const room = (ALSO_PILL.height + 1) * s;
  const lifted = height - CHIP_LIFT * s;
  const top = lifted >= room ? lifted : height - (STRIP + 1 + CHIP) * s;
  return { pill: Math.max(0, Math.min(pill, top - room)), chip: Math.max(top, room) };
}
