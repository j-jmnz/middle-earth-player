// The web and desktop copy of ../peek.ts (docs/design-system.md, Card pool). The pointer resting on a grid card fills the detail pane
// with it; a click pins that card. What the pointer filled stays while the pointer is on the pane, goes a moment after it leaves both,
// and Escape clears it at once (WCAG 1.4.13). A small store of its own, so a hover draws only the pane.
import { useEffect, useSyncExternalStore } from "react";

import type { Peek } from "../peek";

export type { Peek };

/** How long the pointer rests on a card before the pane follows it, so crossing the grid to the pane changes nothing. */
export const REST_MS = 200;
/** How long what it showed stays after the pointer left the card or the pane, so it can get from one to the other. */
export const GRACE_MS = 400;

let shown: string | null = null;
let rest: ReturnType<typeof setTimeout> | undefined;
let grace: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function show(code: string | null): void {
  if (code === shown) return;
  shown = code;
  for (const listener of listeners) listener();
}

function hold(): void {
  clearTimeout(rest);
  clearTimeout(grace);
}

export const peek: Peek = {
  enter(code) {
    hold();
    rest = setTimeout(() => show(code), REST_MS);
  },
  leave() {
    hold();
    grace = setTimeout(() => show(null), GRACE_MS);
  },
  stay: hold,
  dismiss() {
    hold();
    show(null);
  },
};

export function subscribePeek(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const peekedCard = (): string | null => shown;

export function usePeekedCard(): string | null {
  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") peek.dismiss();
    };
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("keydown", escape);
      peek.dismiss();
    };
  }, []);
  return useSyncExternalStore(subscribePeek, peekedCard, peekedCard);
}
