// What the table did for the player since the player's last answer, for the top bar's Pauses button (play/chrome/table-menu.canvaskit.tsx; docs/design-system-table.md,
// Pauses and Always use): how many windows the table passed (table-hooks.ts tells each Pass it sends with its window, stops.ts `windowKey`; a window each seat passes in turn counts once), and the pause the table reaches next at the latest, in a few
// words (use-table-choice.ts tells it; null while Pauses are off or the game is at no window), and the pause the player turned off from the dock since that answer (`off`: the
// window it was turned off at, stops.ts `windowKey`, its point and its few words), which the dock's reason line offers to put back. A module store, so the top bar reads it without the game.
import { createStore } from "zustand/vanilla";

import { wordsNow, type Words } from "../../ui/words/index.ts";

export type PauseOff = { window: string; point: string; word: string };
type Trail = { passed: number; last: string | null; next: string | null; off: PauseOff | null; add: (windows: readonly string[]) => void; reset: () => void; setNext: (next: string | null) => void; setOff: (off: PauseOff | null) => void };

export const pauseTrail = createStore<Trail>()((set, get) => ({
  passed: 0,
  last: null,
  next: null,
  off: null,
  add: (windows) => {
    let { passed, last } = get();
    for (const key of windows) {
      if (key !== last) passed += 1;
      last = key;
    }
    if (windows.length > 0) set({ passed, last });
  },
  reset: () => {
    if (get().passed !== 0 || get().last != null || get().off != null) set({ passed: 0, last: null, off: null });
  },
  setNext: (next) => {
    if (get().next !== next) set({ next });
  },
  setOff: (off) => {
    if (get().off !== off) set({ off });
  },
}));

/** The button's words: a pause just turned off, or what was passed and then the next pause; null when there is none of them, and the button shows the preset's name. */
export function trailWords(passed: number, next: string | null, off: string | null = null, w: Words = wordsNow()): string | null {
  if (off) return w.trailOff({ word: off });
  const parts = [passed > 0 ? w.trailPassed({ count: passed }) : null, next ? w.trailNext({ word: next }) : null].filter((part) => part != null);
  return parts.length > 0 ? parts.join(" \u00B7 ") : null;
}
