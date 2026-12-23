// The table on a small phone (docs/design-system-table.md, Small phones; `isSmallTable`, src/ui/size-class.ts): its rows stand closer, the seat's deck and discard pile
// stand at the engagement area's right end so that the characters have the whole width, and a card in play wears a band with its stats at its foot. Pure.
import type { CardSlot, Rect } from "./layout.ts";
import { slotBounds } from "./hits.ts";
import type { Metrics } from "./slots.ts";
import { SECOND_DECKS } from "../store/pile-ids.ts";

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

/**
 * Where the seat's deck and discard pile stand: at the right end of the engagement area (`right`, `y`), left of a second deck that has no discard pile when the game
 * has one. `room` is the width the engagement area gives up. A second deck with a discard pile would leave a fight no room, so the seat's piles then stay beside the
 * play area, as on any other window (layout.ts).
 */
export function smallPiles(at: { right: number; y: number }, pile: { w: number; h: number }, gap: number, second: boolean): { deck: Rect; discard: Rect; second: Rect | null; room: number } {
  const step = pile.w + gap;
  const place = (fromRight: number): Rect => ({ x: at.right - fromRight * step + gap, y: at.y, w: pile.w, h: pile.h });
  const own = second ? 1 : 0;
  return { deck: place(own + 2), discard: place(own + 1), second: second ? place(1) : null, room: (own + 2) * step };
}

// The piles that keep their word: a second deck, whose picture does not tell it from another.
const WORDED: ReadonlySet<string> = new Set(SECOND_DECKS);

// The least of a band that holds three numbers and of a card's part above the front row that holds a band and a token, in points.
const BAND_LEAST = 24;
const BACK_LEAST = 40;

/**
 * The part of a card's band that the cards drawn after it leave uncovered, from the card's left edge: whole, or cut at the left or the right by a neighbour of a
 * squeezed row or a fight. Null when it has no room for its numbers, so the card keeps its pills.
 */
function bandRoom(band: Rect, over: readonly Rect[]): { statLeft?: number; statRoom?: number } | null {
  let from = 0;
  let to = band.w;
  for (const other of over) {
    if (other.x >= band.x + band.w || other.x + other.w <= band.x || other.y >= band.y + band.h || other.y + other.h <= band.y) continue;
    if (other.x > band.x) to = Math.min(to, other.x - band.x);
    else from = Math.max(from, other.x + other.w - band.x);
  }
  if (to - from < BAND_LEAST) return null;
  return from === 0 && to === band.w ? {} : { statLeft: from, statRoom: to - from };
}

/**
 * The slots as a small phone draws them: a pile is its picture and its count with no word under it (`bare`), and a card of `banded` in staging, the engagement area or
 * the play area or the active location's place has its stat band (`statBand`), at its foot or, in the back row of two, at the foot of the part the front row leaves.
 */
export function forSmallTable(slots: readonly CardSlot[], banded: ReadonlySet<string>, scale: number): CardSlot[] {
  const height = statBandHeight(scale);
  return slots.map((slot, at) => {
    // The deck whose top card can be played is a card in the deck's place.
    if (slot.kind === "pile" || slot.zone === "deck") return slot.fold || WORDED.has(slot.zone) ? slot : { ...slot, bare: true as const };
    const inRow = slot.zone === "staging" || slot.zone === "engaged" || slot.zone === "play" || slot.zone === "activeLocation" || slot.zone === "secondActiveLocation";
    if (slot.kind !== "card" || !inRow || slot.frame != null || slot.landscape || slot.faceDown || !banded.has(slot.id)) return slot;
    const box = slotBounds(slot);
    const shown = slot.coveredFrom != null ? Math.min(box.h, slot.coveredFrom - box.y) : box.h;
    if (shown < BACK_LEAST) return slot;
    const over = slots.slice(at + 1).filter((other) => (other.kind === "card" || other.kind === "shadow") && other.zone === slot.zone);
    const room = bandRoom({ x: box.x, y: box.y + shown - height, w: box.w, h: height }, over.map(slotBounds));
    return room ? { ...slot, statBand: height, ...room } : slot;
  });
}
