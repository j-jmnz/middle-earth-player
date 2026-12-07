// What the table did for the player since the player's last answer, for the top bar's Pauses button (play/chrome/table-menu.canvaskit.tsx; docs/design-system-table.md,
// Pauses and Always use): how many windows the table passed (table-hooks.ts counts them as it sends them), and the pause the table reaches next at the latest, in a few
// words (use-table-choice.ts tells it; null while Pauses are off or the game is at no window). A module store, so the top bar reads it without the game.
import { createStore } from "zustand/vanilla";

type Trail = { passed: number; next: string | null; add: (count: number) => void; reset: () => void; setNext: (next: string | null) => void };

export const pauseTrail = createStore<Trail>()((set, get) => ({
  passed: 0,
  next: null,
  add: (count) => {
    if (count > 0) set({ passed: get().passed + count });
  },
  reset: () => {
    if (get().passed !== 0) set({ passed: 0 });
  },
  setNext: (next) => {
    if (get().next !== next) set({ next });
  },
}));

/** The button's words: what was passed, then the next pause; null when there is neither, and the button shows the preset's name. */
export function trailWords(passed: number, next: string | null): string | null {
  const parts = [passed > 0 ? `Passed ${passed}` : null, next ? `Next: ${next}` : null].filter((part) => part != null);
  return parts.length > 0 ? parts.join(" \u00B7 ") : null;
}
