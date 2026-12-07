// The table's Continue for a revealed card that waits for a tap (motion/reveal-continue.tsx), for the keys on the web and the desktop: while a card waits,
// Space presses Continue, not the dock's primary, and the dock wears no key labels (screens/table/use-table-back.canvaskit.ts; dock/web/dock-slots.ts, coverDocks).
// The canvas sets the press while a card waits and clears it after.
import { createStore } from "zustand/vanilla";

export const revealWaitStore = createStore<{ next: (() => void) | null }>()(() => ({ next: null }));

/** Sets or clears the press of the waiting card's Continue. */
export function setRevealNext(next: (() => void) | null): void {
  if (revealWaitStore.getState().next !== next) revealWaitStore.setState({ next });
}
