// The card the mouse is over, for the other player's mark (docs/design-system-table.md, Live signals). A phone has no pointer that rests, so this does nothing there; the web and the desktop read the page's
// pointer in hover.canvaskit.ts.
import type { CardSlot } from "../../../play/layout/layout";

/** Watches the pointer over the table's canvas and tells which card it is over (null when none). Returns the stop. */
export function watchHover(_frame: { width: number; height: number }, _slots: () => readonly CardSlot[], _onHover: (id: string | null) => void): () => void {
  return () => {};
}
