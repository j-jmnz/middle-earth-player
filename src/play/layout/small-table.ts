// The table on a small phone (docs/design-system-table.md, Small phones; `isSmallTable`, src/ui/size-class.ts): its rows stand closer, the seat's deck and discard pile
// stand at the engagement area's right end so that the characters have the whole width, and a card in play wears a band with its stats at its foot. Pure.
import type { CardSlot, Rect } from "./layout.ts";
import { slotBounds } from "./hits.ts";
import type { Metrics } from "./slots.ts";

/** The room above staging and the gaps between the rows, down the canvas: Medium's points, times the UI scale. */
const TIGHT = { top: 4, gap: 3 };

/** The gaps down the canvas: the table's own, or a small phone's tighter ones. */
export function gapsDown(m: Metrics, small: boolean): { top: number; gap: number } {
  return small ? { top: TIGHT.top * m.scale, gap: TIGHT.gap * m.scale } : { top: m.gutter, gap: m.gap };
}

/** The stat band's height at the foot of a card, in points at Medium, and the least it takes: its numbers are never under 12 points. */
export const STAT_BAND = 16;
export const STAT_BAND_MIN = 14;
export const statBandHeight = (scale: number): number => Math.max(STAT_BAND_MIN, STAT_BAND * scale);

/** Where the seat's deck and discard pile stand: at the right end of the engagement area, left of the second slot's piles when the game has them. */
export function seatPiles(secondDeck: Rect, secondDiscard: Rect, second: boolean, step: number): { deck: Rect; discard: Rect } {
  const left = second ? step : 0;
  return { deck: { ...secondDeck, x: secondDeck.x - left }, discard: { ...secondDiscard, x: secondDiscard.x - left } };
}

// The piles whose place and picture say what they are: the seat's pair, the encounter pair, the victory display and each second discard pile. A second deck keeps its word.
const WORDED = new Set(["corsairDeck", "unchartedDeck", "grottoDeck", "evilCreaturesDeck", "balrogDeck", "ravenDeck", "cavesDeck", "haradDeck", "angmarOrcDeck", "powerOfMordorDeck", "smaugDeck", "investigationDeck", "sackDeck", "sharkeyDeck", "riddleDeck"]);

/**
 * The slots as a small phone draws them: a pile is its picture and its count with no word under it (`bare`), and a card of `banded` in staging, the engagement area or
 * the play area has room for its stat band (`statBand`). A card under the front row of two stacked rows shows its top alone, so it has none.
 */
export function forSmallTable(slots: readonly CardSlot[], banded: ReadonlySet<string>, scale: number): CardSlot[] {
  return slots.map((slot, at) => {
    if (slot.kind === "pile") return slot.fold || WORDED.has(slot.zone) ? slot : { ...slot, bare: true as const };
    const inRow = slot.zone === "staging" || slot.zone === "engaged" || slot.zone === "play";
    if (slot.kind !== "card" || !inRow || slot.frame != null || slot.landscape || slot.faceDown || slot.coveredFrom != null || !banded.has(slot.id)) return slot;
    const box = slotBounds(slot);
    const next = slots.slice(at + 1).map((other) => (other.kind === "card" && other.zone === slot.zone ? slotBounds(other) : null));
    const covers = next.filter((other) => other != null && other.x > box.x && other.x < box.x + box.w && other.y < box.y + box.h && box.y < other.y + other.h).map((other) => (other?.x ?? 0) - box.x);
    return { ...slot, statBand: statBandHeight(scale), ...(covers.length > 0 ? { statWidth: Math.min(...covers) } : {}) };
  });
}
