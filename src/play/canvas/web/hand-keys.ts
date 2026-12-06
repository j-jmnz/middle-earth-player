// The hand by key on the web and the desktop (docs/design-system-table.md, Pointer and keys): the drawn table's mouse hook (hand-gestures.canvaskit.ts) registers what
// the arrows, Enter and the others do to its hand here, on the same raise, spread and lift the hover uses, and the table's key route (screens/table/web/table-key-route.ts)
// runs them. No hand is registered while the table is a list (Show the table as a list, or CanvasKit not loaded yet), so the keys then do what the page does with them.
//
// A hand takes keys only while the key would run on it: it has cards and no spotlight plays (the hook's `ready`), and the table screen's gate says nothing stands over
// the table (use-table-back.canvaskit.ts registers it). Otherwise the relay leaves every key to the page: Escape goes to the table's Back, and the arrows to a volume
// slider in a panel. The latest hand and gate mounted are the ones the keys reach, as the docks' (dock-slots.ts). The Enter that opens the raised card's sheet
// leaves the next Enter to confirm it (table-shortcuts.ts).
import type { HandAct } from "../../../ui/web/table-shortcuts.ts";

export type { HandAct };

export type HandKeys = {
  // The hand has cards and no spotlight plays.
  ready: () => boolean;
  // Whether the hand is open because of a key (a hand the pointer opened leaves Enter, Down and Escape to the page, and takes Up through `open`).
  keyed: () => boolean;
  // Whether the hand is open at all (a key or the pointer opened it): Up shows its lifted card large then.
  open: () => boolean;
  run: (act: HandAct) => void;
};

const hands: HandKeys[] = [];
const gates: (() => boolean)[] = [];

// Adds an entry on top; returns its removal, which removes that entry only.
function push<T>(list: T[], entry: T): () => void {
  list.push(entry);
  return () => {
    const at = list.lastIndexOf(entry);
    if (at >= 0) list.splice(at, 1);
  };
}

/** Registers the drawn hand; returns its removal. */
export function registerHand(next: HandKeys): () => void {
  return push(hands, next);
}

/** Registers the table screen's gate: whether nothing stands over the table, so its hand may take keys. Returns its removal. */
export function registerHandGate(open: () => boolean): () => void {
  return push(gates, open);
}

// Enter opened the raised card's sheet (a Play sheet), so the next Enter confirms it. Ended by that Enter, by the sheet closing, by a press of the pointer and by
// the next key on the hand.
let confirming = false;

/** Whether a drawn hand takes keys now, whether a key has opened it (never while it takes none, so Escape then stays the table's Back), whether it is open at all, and whether Enter confirms. */
export function handState(): { ready: boolean; keyed: boolean; open: boolean; confirms: boolean } {
  const hand = hands.at(-1);
  const gate = gates.at(-1);
  const ready = hand != null && gate != null && hand.ready() && gate();
  return { ready, keyed: ready && hand.keyed(), open: ready && hand.open(), confirms: confirming };
}

/** Runs a key's act on the drawn hand, if there is one: Enter's leaves the next Enter to confirm what it opened. */
export function runHand(act: HandAct): void {
  const hand = hands.at(-1);
  if (!hand) return;
  confirming = act === "play" && hand.keyed();
  hand.run(act);
}

/** Ends Enter's confirm: it confirmed, or the sheet it opened is gone, or the pointer took over. */
export function endConfirm(): void {
  confirming = false;
}

/**
 * The card an arrow lifts in a hand of `count` cards: on a closed hand the first (Right) or the last (Left), on an open one the next along, never past either end;
 * -1 in an empty hand.
 */
export function arrowLift(act: "prev" | "next", count: number, open: boolean, index: number): number {
  if (count <= 0) return -1;
  const by = act === "next" ? 1 : -1;
  if (!open || index < 0) return by > 0 ? 0 : count - 1;
  return Math.min(count - 1, Math.max(0, index + by));
}
