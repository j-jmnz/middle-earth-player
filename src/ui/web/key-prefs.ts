// The web's and the desktop's own settings, "desktop settings" in the app's words (docs/design-system-table.md, Pointer and keys, Wide window): whether the single character shortcuts work (table-shortcuts.ts),
// whether the dock's buttons show their keys, whether a gamepad is read, and whether the table is fitted to a large window (table-fit.ts). They are not table settings, since the phone has no such keys and its settings stay as they are (docs/architecture.md,
// Screens): src/screens/settings/store.canvaskit.ts keeps them in user.db's `settings` table under their own key, and the web's Settings page draws their rows.
import { createStore } from "zustand/vanilla";

export type KeyPrefs = {
  // Space, the numbers, Z, S, ? and the hand keys. Off leaves Escape and Ctrl+Z or Cmd+Z.
  shortcuts: boolean;
  // A small key label on each dock button that has a key.
  hints: boolean;
  // The first-game question "How often should the table stop?" was answered or closed (play/chrome/web/stops-ask.tsx); it asks once. Kept here since the phone has no such question.
  stopsAsked: boolean;
  // The table drawn to the window's size, as one centred block (table-fit.ts; Settings, Appearance).
  fit: boolean;
  // Whether a gamepad is read (gamepad/pad-loop.ts), and whether its A and B change places.
  pad: boolean;
  padSwap: boolean;
};

export const DEFAULT_KEY_PREFS: KeyPrefs = { shortcuts: true, hints: true, stopsAsked: false, fit: true, pad: true, padSwap: false };

/** The stored value, defaulted where a key is missing or not a boolean. */
export function parseKeyPrefs(value: unknown): KeyPrefs {
  const row = typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  const flag = (stored: unknown, fallback: boolean) => (typeof stored === "boolean" ? stored : fallback);
  return { shortcuts: flag(row.shortcuts, DEFAULT_KEY_PREFS.shortcuts), hints: flag(row.hints, DEFAULT_KEY_PREFS.hints), stopsAsked: flag(row.stopsAsked, DEFAULT_KEY_PREFS.stopsAsked), fit: flag(row.fit, DEFAULT_KEY_PREFS.fit), pad: flag(row.pad, DEFAULT_KEY_PREFS.pad), padSwap: flag(row.padSwap, DEFAULT_KEY_PREFS.padSwap) };
}

export type KeyPrefsState = { prefs: KeyPrefs; update: (change: Partial<KeyPrefs>) => void; hydrate: (prefs: KeyPrefs) => void };

export const keyPrefs = createStore<KeyPrefsState>()((set, get) => ({
  prefs: DEFAULT_KEY_PREFS,
  update: (change) => set({ prefs: { ...get().prefs, ...change } }),
  hydrate: (prefs) => set({ prefs }),
}));
