// Where a damage token stands on a card that the next cards partly cover (docs/design-system-table.md, Tokens and effects). The token's place is the card's
// top right corner, which is the first part a neighbour in a squeezed row lies over, so it stands at the right end of what is left. Pure.
import { TOKEN } from "../canvas/token-spots.ts";
import { shownBounds } from "./hits.ts";
import type { CardSlot, Rect } from "./layout.ts";

// The token and a point on each side (tokenSpot): the least a covered card gives it, and how deep its corner is.
const LEAST = TOKEN + 2;

/** The width of `rect`, from its left edge, that the cards over it leave of the band its damage token stands in, or null when they leave the corner bare. */
function roomLeft(rect: Rect, over: readonly Rect[], s: number): number | null {
  const foot = rect.y + LEAST * s;
  const right = rect.x + rect.w;
  let room = rect.w;
  for (const other of over) {
    if (other.y >= foot || other.y + other.h <= rect.y || other.x >= right || other.x + other.w <= right - LEAST * s) continue;
    room = Math.min(room, other.x - rect.x);
  }
  return room >= rect.w ? null : Math.max(LEAST * s, room);
}

/** The slots with the room each damaged card's token has (`tokenRoom`). A slot is drawn under every later one. A portrait's marks and a card whose own group narrows it (`shown`) keep their places. */
export function withTokenRoom(slots: readonly CardSlot[], scale: number): CardSlot[] {
  return slots.map((slot, at) => {
    if (slot.kind !== "card" || slot.damage <= 0 || slot.frame != null || slot.shown != null) return slot;
    const room = roomLeft(shownBounds(slot), slots.slice(at + 1).map(shownBounds), scale);
    return room == null ? slot : { ...slot, tokenRoom: room };
  });
}
