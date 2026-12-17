// The places the canvas laid out, kept for what draws over it (docs/design-system-table.md, Live signals): the other player's Point at a place stands on its rect, and a long press on empty ground asks which place it is on.
// Written with the slots when an online table's layout changes (`slot-reads.ts`); local play writes none. `words` are the rects of the words the canvas draws in an empty zone ("No enemy engaged"), which a chip keeps clear of.
// The top bar's seat threat dials are places too: the table view publishes their rects in the layer's points (above the canvas, so a negative y), and `placesOf` lists them after the canvas's spots.
import type { Rect } from "../layout/layout.ts";
import type { SpotRect } from "../layout/spots.ts";
import type { TableStore } from "./store.ts";

export type Places = { spots: readonly SpotRect[]; words: readonly Rect[] };

const NONE: Places = { spots: [], words: [] };
type Held = { places: Places; dials: readonly SpotRect[]; joined: Places; listeners: Set<() => void> };
const held = new WeakMap<TableStore, Held>();

const heldBy = (store: TableStore): Held => {
  const known = held.get(store);
  if (known) return known;
  const made: Held = { places: NONE, dials: [], joined: NONE, listeners: new Set<() => void>() };
  held.set(store, made);
  return made;
};

// The canvas's places with the dials after them; made again only when one of them changed, so a reader's snapshot is stable.
function join(now: Held): void {
  now.joined = now.dials.length === 0 ? now.places : { spots: [...now.places.spots, ...now.dials], words: now.places.words };
  for (const listener of [...now.listeners]) listener();
}

const sameRect = (a: Rect, b: Rect): boolean => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
const sameList = <T>(a: readonly T[], b: readonly T[], same: (x: T, y: T) => boolean): boolean => a.length === b.length && a.every((one, at) => same(one, b[at] as T));

/** Keeps the places and tells the readers when they differ from the last ones (the canvas calls it on each render; a layout that did not move is no news). */
export function publishPlaces(store: TableStore, places: Places): void {
  const now = heldBy(store);
  if (sameList(now.places.spots, places.spots, (a, b) => a.spot === b.spot && sameRect(a.rect, b.rect)) && sameList(now.places.words, places.words, sameRect)) return;
  now.places = places;
  join(now);
}

/** Keeps the rects of the top bar's seat threat dials (empty: none). Tells the readers when they differ from the last ones. */
export function publishDials(store: TableStore, dials: readonly SpotRect[]): void {
  const now = heldBy(store);
  if (sameList(now.dials, dials, (a, b) => a.spot === b.spot && sameRect(a.rect, b.rect))) return;
  now.dials = dials;
  join(now);
}

export const placesOf = (store: TableStore): Places => heldBy(store).joined;

export function subscribePlaces(store: TableStore, listener: () => void): () => void {
  const now = heldBy(store);
  now.listeners.add(listener);
  return () => void now.listeners.delete(listener);
}
