// The card the Alt look shows now, if any (docs/design-system-table.md, Pointer and keys): the page events (web/alt-look-events.ts) set it, and the small layer that draws it
// (web/alt-look-layer.tsx) reads it, so a pointer move over a card renders that layer and never the table's canvas. Rectangles are in the page's client points.
import { createStore } from "zustand/vanilla";

import type { Rect } from "../../layout/layout.ts";
import { inLeftHalf } from "./alt-look-place.ts";

export type AltLookRequest = {
  // The card shown: its id, the picture key that draws it, and whether it is printed sideways.
  id: string;
  picture: string;
  landscape: boolean;
  // The card the pointer is on (where the look stands next to), the bounds the look stays inside (the table's block less the command column), and the pointer.
  anchor: Rect;
  bounds: Rect;
  pointer: { x: number; y: number };
};

const sameRect = (a: Rect, b: Rect) => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;

/** Whether two requests ask for the same look, so a store that gets the same one again does not tell its readers. The pointer counts only by its half of the bounds, the one thing the place reads of it, so a move over one card renders nothing. */
export function sameAltLook(a: AltLookRequest | null, b: AltLookRequest | null): boolean {
  if (a === null || b === null) return a === b;
  return a.id === b.id && a.picture === b.picture && a.landscape === b.landscape && sameRect(a.anchor, b.anchor) && sameRect(a.bounds, b.bounds) && inLeftHalf(a.bounds, a.pointer) === inLeftHalf(b.bounds, b.pointer);
}

export const altLookStore = createStore<{ request: AltLookRequest | null; set: (request: AltLookRequest | null) => void }>()((set, get) => ({
  request: null,
  set: (request) => {
    if (!sameAltLook(get().request, request)) set({ request });
  },
}));
