// The card a mouse or a pen is over, on the web and the desktop (docs/design-system-table.md, Live signals), told to the other player's mark. One passive listener on the page's pointer moves: the point is read against
// the table's canvas (`onTable`, so a sheet over it shuts it out), the card is the topmost slot under it, and the callback runs only when the card changes. A touch never hovers, and nothing is prevented or kept
// but the last card.
import { onTable } from "../../../play/canvas/web/on-table";
import { hitSlot } from "../../../play/layout/hits";
import type { CardSlot } from "../../../play/layout/layout";

export function watchHover(frame: { width: number; height: number }, slots: () => readonly CardSlot[], onHover: (id: string | null) => void): () => void {
  let last: string | null = null;
  const tell = (id: string | null) => {
    if (id === last) return;
    last = id;
    onHover(id);
  };
  const move = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    const at = onTable(event.target, event.clientX, event.clientY, frame);
    if (!at) return tell(null);
    const all = slots();
    const slot = all[hitSlot(all, at.x, at.y)];
    tell(slot && slot.kind !== "pile" ? slot.id : null);
  };
  const leave = () => tell(null);
  document.addEventListener("pointermove", move, { passive: true, capture: true });
  document.addEventListener("pointerleave", leave, { passive: true, capture: true });
  return () => {
    document.removeEventListener("pointermove", move, { capture: true });
    document.removeEventListener("pointerleave", leave, { capture: true });
    tell(null);
  };
}
