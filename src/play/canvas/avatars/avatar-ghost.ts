// A card that leaves the table or is revealed is drawn as a card (docs/plans/avatar-table-view.md, Attachments, shadow cards and tokens; the avatar's numbers
// are of a card in play, and a card going to its pile has none): its slot is the table's card centred on the avatar's box, so it moves from and to the same place. Pure.
import type { CardSlot } from "../../layout/layout.ts";

/** `slot` with no frame, as a card of the table's size centred on the slot's box. */
export function asCard(slot: CardSlot, card: { w: number; h: number }): CardSlot {
  const { frame, stripSize, faded, ...rest } = slot;
  void frame;
  void stripSize;
  void faded;
  return { ...rest, x: slot.x + (slot.w - card.w) / 2, y: slot.y + (slot.h - card.h) / 2, w: card.w, h: card.h };
}
