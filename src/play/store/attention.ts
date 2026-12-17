// What the player's hand is on at an online table, for the live signals (docs/design-system-table.md, Live signals): the card under a finger that rests and the card a drag carries with its point, as the canvas's gestures
// report them. UI-only and apart from the table store, so a report re-renders nothing: the signal layer subscribes to it and sends. Local play never writes here (the canvas passes the gestures no callback).
import type { TableStore } from "./store.ts";

export type Dragged = { id: string; x: number; y: number };

export interface Attention {
  subscribe(listener: () => void): () => void;
  rested(): string | null;
  dragged(): Dragged | null;
  /** The card under a finger that rests, or null when it lifts. */
  rest(id: string | null): void;
  /** The dragged card and its point (shares of the canvas), or "" for the card when the drag ended. */
  drag(id: string, x: number, y: number): void;
  /** A long press on empty ground or a pile (a point of the canvas): the layer opens the place menu there. Heard by `onHold` listeners only, so a press wakes nothing else. */
  hold(x: number, y: number): void;
  onHold(listener: (x: number, y: number) => void): () => void;
}

const held = new WeakMap<TableStore, Attention>();

/** The table's attention, made once for a table store. */
export function attentionOf(store: TableStore): Attention {
  const known = held.get(store);
  if (known) return known;
  let rest: string | null = null;
  let drag: Dragged | null = null;
  const listeners = new Set<() => void>();
  const holders = new Set<(x: number, y: number) => void>();
  const tell = () => {
    for (const listener of [...listeners]) listener();
  };
  const made: Attention = {
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    hold(x, y) {
      for (const listener of [...holders]) listener(x, y);
    },
    onHold(listener) {
      holders.add(listener);
      return () => void holders.delete(listener);
    },
    rested: () => rest,
    dragged: () => drag,
    rest(id) {
      if (id === rest) return;
      rest = id;
      tell();
    },
    drag(id, x, y) {
      const next = id === "" ? null : { id, x, y };
      if (next === null && drag === null) return;
      drag = next;
      tell();
    },
  };
  held.set(store, made);
  return made;
}
