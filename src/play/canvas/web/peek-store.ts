// The card the Alt look shows now, if any (docs/design-system-table.md, Pointer and keys): the page events (peek-events.ts) set it, and the small layer that draws it
// (peek-layer.tsx) reads it, so a pointer move over a card renders that layer and never the table's canvas. Rectangles are in the page's client points.
import { createStore } from "zustand/vanilla";

import type { Rect } from "../../layout/layout.ts";

export type PeekRequest = {
  // The card shown: its id, the picture key that draws it, and whether it is printed sideways.
  id: string;
  picture: string;
  landscape: boolean;
  // The card the pointer is on (where the look stands beside), the table's block the look stays inside, and the pointer.
  anchor: Rect;
  bounds: Rect;
  pointer: { x: number; y: number };
};

const sameRect = (a: Rect, b: Rect) => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;

/** Whether two requests ask for the same look, so a store that gets the same one again does not tell its readers. */
export function samePeek(a: PeekRequest | null, b: PeekRequest | null): boolean {
  if (a === null || b === null) return a === b;
  return a.id === b.id && a.picture === b.picture && a.landscape === b.landscape && sameRect(a.anchor, b.anchor) && sameRect(a.bounds, b.bounds) && a.pointer.x === b.pointer.x && a.pointer.y === b.pointer.y;
}

export const peekStore = createStore<{ request: PeekRequest | null; set: (request: PeekRequest | null) => void }>()((set, get) => ({
  request: null,
  set: (request) => {
    if (!samePeek(get().request, request)) set({ request });
  },
}));
