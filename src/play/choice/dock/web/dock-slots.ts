// The dock's buttons by key on the web and the desktop, the part with no view (dock-keys.tsx draws the keys and registers the dock): which button a key names, and the
// docks mounted now, the latest on top, which is the one the keys reach.
import { primaryReady, type Dock, type DockButton } from "../../table-choice.ts";

// "primary", or the index of one of the other answers.
export type DockSlot = "primary" | number;
type Press = (slot: DockSlot) => boolean;

const docks: Press[] = [];

/** Adds a dock's press on top of the others; returns its removal. */
export function registerDock(press: Press): () => void {
  docks.push(press);
  return () => {
    const at = docks.lastIndexOf(press);
    if (at >= 0) docks.splice(at, 1);
  };
}

/** Runs the press of the latest dock's button in `slot`; false when no dock is mounted or it has no such button, or the primary is disabled. */
export function pressDock(slot: DockSlot): boolean {
  const top = docks.at(-1);
  return top ? top(slot) : false;
}

/** The button a slot names on a dock: the primary only while it is ready, an answer only while it is there. */
export function dockButton(dock: Dock, slot: DockSlot): DockButton | null {
  if (slot === "primary") return dock.primary && primaryReady(dock) ? dock.primary : null;
  return dock.secondary[slot] ?? null;
}

