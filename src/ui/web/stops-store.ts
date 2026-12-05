// The Stops layers over the table on the web and the desktop (play/chrome/web/stops-panel.tsx and stops-ask.tsx draw them; play/canvas/table-keys.ts keeps every
// other key from the table while one is open; docs/design-system-table.md, Stops and Always use): whether the panel is open, whether the first-game question is,
// and whether the quest advance screen is up (screens/table/use-table-back.canvaskit.ts tells it, null before the table has), which the question waits for.
import { createStore } from "zustand/vanilla";

import { keyPrefs } from "./key-prefs.ts";

type Flag = { open: boolean; set: (open: boolean) => void };
const flag = () => createStore<Flag>()((set) => ({ open: false, set: (open) => set({ open }) }));

export const stopsPanel = flag();
export const stopsAsk = flag();
export const tableAdvance = createStore<{ up: boolean | null; set: (up: boolean | null) => void }>()((set) => ({ up: null, set: (up) => set({ up }) }));

/** Closes the question; it was asked, so it never shows again (key-prefs.ts, stopsAsked). */
export function closeStopsAsk(): void {
  stopsAsk.getState().set(false);
  if (!keyPrefs.getState().prefs.stopsAsked) keyPrefs.getState().update({ stopsAsked: true });
}

/** Whether a Stops layer is over the table. */
export function stopsLayerOpen(): boolean {
  return stopsPanel.getState().open || stopsAsk.getState().open;
}

/** Calls `fn` each time a Stops layer opens over the table; returns its removal. The Alt look ends on it (play/canvas/table-canvas.tsx): an open cover shows no look. */
export function onStopsLayerOpen(fn: () => void): () => void {
  const watch = (state: Flag, before: Flag) => {
    if (state.open && !before.open) fn();
  };
  const unwatchPanel = stopsPanel.subscribe(watch);
  const unwatchAsk = stopsAsk.subscribe(watch);
  return () => {
    unwatchPanel();
    unwatchAsk();
  };
}
