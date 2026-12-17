// The custom actions an online table adds to a card for a screen reader (docs/design-system-table.md, Live signals; docs/design-system-table.md, Screen reader): Point at this card and the rows that prepare an answer, which a sighted
// player reaches from the card menu. The layer over the table (src/screens/online/signals) registers them for its table store; the reader table (`canvas/reader-table.tsx`) reads them and draws them as the card's actions. UI-only and
// apart from the table store, so a registration renders nothing but the reader. Local play registers none.
import type { Spot } from "../layout/spots.ts";
import type { TableStore } from "./store.ts";

export type ReaderAction = { name: string; label: string };
export interface ReaderActions {
  /** The actions for a card of the table, in the order the menu has them. */
  of(cardId: string): readonly ReaderAction[];
  /** Does the action `name` on the card. */
  run(cardId: string, name: string): void;
  /** The actions for a place of the table that is not a card (a zone's heading, a pile): Point at it. */
  ofSpot(spot: Spot): readonly ReaderAction[];
  /** Does the action `name` on the place. */
  runSpot(spot: Spot, name: string): void;
}

const NONE: ReaderActions = { of: () => [], run: () => undefined, ofSpot: () => [], runSpot: () => undefined };
const held = new WeakMap<TableStore, { actions: ReaderActions; listeners: Set<() => void> }>();

const heldBy = (store: TableStore) => {
  const known = held.get(store);
  if (known) return known;
  const made = { actions: NONE, listeners: new Set<() => void>() };
  held.set(store, made);
  return made;
};

/** Registers the actions of an online table, or takes them away (null). */
export function publishReaderActions(store: TableStore, actions: ReaderActions | null): void {
  const now = heldBy(store);
  now.actions = actions ?? NONE;
  for (const listener of [...now.listeners]) listener();
}

export const readerActionsOf = (store: TableStore): ReaderActions => heldBy(store).actions;

export function subscribeReaderActions(store: TableStore, listener: () => void): () => void {
  const now = heldBy(store);
  now.listeners.add(listener);
  return () => void now.listeners.delete(listener);
}

/** What a reader's action on a card does: "show" opens the card large through `show` (never an online table's card menu, which a long press opens), any other name is one the layer registered. */
export function runReaderAction(name: string, cardId: string, show: (cardId: string) => void, extra: ReaderActions): void {
  if (name === "show") show(cardId);
  else extra.run(cardId, name);
}
