// The places of the table a Point can name besides a card (docs/design-system-table.md, Live signals): the layout's zones and piles of the seat shown, each under the spot name the protocol knows (`SPOTS`), and the spot at a
// point of the canvas. Pure. A place the layout does not give room (a zero rect) is not a spot, and the hand and the play area are none.
import type { Rect, TableLayout } from "./layout.ts";

/** The names of the places, as the online protocol lists them (`SPOTS`, src/campaign/online/protocol/signals.ts; src/screens/online/signals/spots-match.test.ts holds the two lists equal). */
export type Spot = "quest" | "staging" | "location" | "location2" | "engaged:0" | "engaged:1" | "deck:0" | "deck:1" | "discard:0" | "discard:1" | "threat:0" | "threat:1" | "encounterDeck" | "encounterDiscard";

export type SpotRect = { spot: Spot; rect: Rect };

const seated = (seat: number): 0 | 1 | null => (seat === 0 || seat === 1 ? seat : null);
const room = (rect: Rect | undefined): rect is Rect => rect !== undefined && rect.w > 0 && rect.h > 0;

/** The spots the table shows now, with their rects: the zones of the table, then the piles, which stand in front of the zones. */
export function spotRects(layout: Pick<TableLayout, "zones" | "piles">, seat: number): SpotRect[] {
  const mine = seated(seat);
  const made: SpotRect[] = [];
  const add = (spot: Spot | null, rect: Rect | undefined) => {
    if (spot !== null && room(rect)) made.push({ spot, rect });
  };
  add("quest", layout.zones.questStage);
  add("staging", layout.zones.staging);
  add("location", layout.zones.activeLocation);
  add("location2", layout.zones.secondActiveLocation);
  add(mine === null ? null : `engaged:${mine}`, layout.zones.engaged);
  add(mine === null ? null : `deck:${mine}`, layout.piles.deck);
  add(mine === null ? null : `discard:${mine}`, layout.piles.discard);
  add("encounterDeck", layout.piles.encounterDeck);
  add("encounterDiscard", layout.piles.encounterDiscard);
  return made;
}

/** The spot under a point: the smallest rect that holds it, so a pile wins over the zone it stands in. */
export function spotAt(spots: readonly SpotRect[], x: number, y: number): SpotRect | null {
  let best: SpotRect | null = null;
  for (const one of spots) {
    const { rect } = one;
    if (x < rect.x || y < rect.y || x > rect.x + rect.w || y > rect.y + rect.h) continue;
    if (best === null || rect.w * rect.h < best.rect.w * best.rect.h) best = one;
  }
  return best;
}

/** The spot a screen reader's zone heading or pile stands for, for the seat shown (`zone`: a zone's key in the reader table, or a pile's name), or null for a place a Point cannot name (the hand, the play area, a second deck). */
export function readerSpot(zone: string, seat: number): Spot | null {
  const mine = seated(seat);
  if (zone === "questStage") return "quest";
  if (zone === "staging") return "staging";
  if (zone === "activeLocation") return "location";
  if (zone === "secondActiveLocation") return "location2";
  if (zone === "encounterDeck" || zone === "encounterDiscard") return zone;
  if (mine === null) return null;
  if (zone === "engaged") return `engaged:${mine}`;
  if (zone === "deck") return `deck:${mine}`;
  if (zone === "discard") return `discard:${mine}`;
  return null;
}
