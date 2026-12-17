// The card slots the canvas laid out, kept for what draws over it (docs/design-system-table.md, Live signals): the marks of the other player and the card menu stand on a card's rectangle, and the canvas does not render for them.
// The canvas writes the slots of an online table when its layout changes; a reader gets the last ones and a call when they change. Local play writes none.
import type { CardSlot } from "../layout/layout.ts";
import type { TableStore } from "./store.ts";

interface Held {
  slots: readonly CardSlot[];
  listeners: Set<() => void>;
}

const NONE: readonly CardSlot[] = [];
const held = new WeakMap<TableStore, Held>();

const heldBy = (store: TableStore): Held => {
  const known = held.get(store);
  if (known) return known;
  const made: Held = { slots: NONE, listeners: new Set() };
  held.set(store, made);
  return made;
};

/** The canvas's slots as laid out now. */
export function publishSlots(store: TableStore, slots: readonly CardSlot[]): void {
  const now = heldBy(store);
  if (now.slots === slots) return;
  now.slots = slots;
  for (const listener of [...now.listeners]) listener();
}

export const slotsOf = (store: TableStore): readonly CardSlot[] => heldBy(store).slots;

export function subscribeSlots(store: TableStore, listener: () => void): () => void {
  const now = heldBy(store);
  now.listeners.add(listener);
  return () => void now.listeners.delete(listener);
}
