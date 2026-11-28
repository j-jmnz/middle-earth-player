// The hand by key on the web and the desktop (docs/design-system-table.md, Pointer and keys): the drawn table's mouse hook (hand-gestures.canvaskit.ts) registers what
// the arrows, Enter and the others do to its hand here, on the same raise, spread and lift the hover uses, and the table's key route (screens/table/web/table-key-route.ts)
// runs them. No hand is registered while the table is a list (Table as a list, or CanvasKit not loaded yet), so the keys then do what the page does with them.
import type { HandAct } from "../../../ui/web/table-shortcuts.ts";

export type { HandAct };

export type HandKeys = {
  // Whether the hand is open because of a key (a hand the pointer opened leaves Enter, Up, Down and Escape to the page).
  keyed: () => boolean;
  run: (act: HandAct) => void;
};

let hand: HandKeys | null = null;

/** Registers the drawn hand; returns its removal. */
export function registerHand(next: HandKeys): () => void {
  hand = next;
  return () => {
    if (hand === next) hand = null;
  };
}

/** Whether a drawn hand takes keys now, and whether a key has opened it. */
export function handState(): { ready: boolean; keyed: boolean } {
  return { ready: hand != null, keyed: hand?.keyed() ?? false };
}

/** Runs a key's act on the drawn hand, if there is one. */
export function runHand(act: HandAct): void {
  hand?.run(act);
}
