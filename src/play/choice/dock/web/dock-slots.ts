// The dock's buttons by key on the web and the desktop, the part with no view (dock-keys.tsx draws the keys and registers the dock): which button a key names, and the
// docks mounted now, the latest on top, which is the one the keys reach. `dockKeys` says which dock that is, and whether a screen over the table that is not a dock
// (the quest advance screen, whose Continue is not a dock button) takes Space instead, so only the dock the keys reach wears its key labels.
import { createStore } from "zustand/vanilla";

import { primaryReady, type Dock, type DockButton } from "../../table-choice.ts";

// "primary", or the index of one of the other answers.
export type DockSlot = "primary" | number;
type Press = (slot: DockSlot) => boolean;

// A mounted dock: a token of its own (the dock's labels compare it with the top) and its press.
type Entry = { token: object; press: Press };

const docks: Entry[] = [];

/** The dock the keys reach (its token), and whether a screen that is not a dock covers it. */
export const dockKeys = createStore<{ top: object | null; covered: boolean }>()(() => ({ top: null, covered: false }));

const tell = () => dockKeys.setState({ top: docks.at(-1)?.token ?? null });

/** Adds a dock's press on top of the others; returns its removal. */
export function registerDock(press: Press, token: object = {}): () => void {
  const entry = { token, press };
  docks.push(entry);
  tell();
  return () => {
    const at = docks.lastIndexOf(entry);
    if (at >= 0) docks.splice(at, 1);
    tell();
  };
}

/** Says whether a screen that is not a dock covers the table's dock (use-table-back.canvaskit.ts: the quest advance screen while its stage asks nothing). */
export function coverDocks(covered: boolean): void {
  if (dockKeys.getState().covered !== covered) dockKeys.setState({ covered });
}

/** Runs the press of the latest dock's button in `slot`; false when no dock is mounted or it has no such button, or the primary is disabled. */
export function pressDock(slot: DockSlot): boolean {
  const top = docks.at(-1);
  return top ? top.press(slot) : false;
}

/** The button a slot names on a dock: the primary only while it is ready, an answer only while it is there. */
export function dockButton(dock: Dock, slot: DockSlot): DockButton | null {
  if (slot === "primary") return dock.primary && primaryReady(dock) ? dock.primary : null;
  return dock.secondary[slot] ?? null;
}


// The primary's word (Marcellus SC 17 in capitals, tracked 1.2; ui/buttons.tsx, PrimaryFace) runs about 10 pt a letter (12 letters measured 117 px at Medium). The
// Space label is about 36 pt wide, 10 pt in from the capsule's end, and keeps 4 pt from the word: the word, centred, needs that much room at each end.
const PRIMARY_LETTER = 10;
const SPACE_ROOM = 50;
// The label's words keep the text floor, so at Small it is no narrower than at Medium.
const SPACE_LEAST = 52;

/** Whether the primary's word leaves room at both ends for the Space label, so the label never lies over the word: one line, centred, at `width`. */
export function spaceFits(label: string, width: number, s: number): boolean {
  return label.length * PRIMARY_LETTER * s + 2 * Math.max(SPACE_ROOM * s, SPACE_LEAST) <= width;
}
