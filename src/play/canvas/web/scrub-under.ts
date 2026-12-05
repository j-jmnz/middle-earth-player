// The card the web's mouse or keys have lifted (docs/design-system-table.md, Pointer and keys): the hover's lift is not a scrub, so it must not open one (Back, Undo and the
// table's keys read scrub-open.ts), yet the canvas draws the lifted copy of that card on top of its neighbours from the same store a scrub's finger fills.
// scrub-open.canvaskit.ts merges this store into the phone's `scrubUnder` and `subscribeScrub`, which the canvas reads.
let under = -1;
const listeners = new Set<() => void>();

/** The card the mouse or keys have lifted (-1 for none). */
export function pointerUnder(): number {
  return under;
}

export function subscribePointer(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The hand's lift moved to card `next` (-1 for none, when the hand goes down). */
export function setScrubUnder(next: number): void {
  if (under === next) return;
  under = next;
  listeners.forEach((listener) => listener());
}
