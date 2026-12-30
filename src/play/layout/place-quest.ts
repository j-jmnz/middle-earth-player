// The quest card and the active location on the table: both stand apart from the rows, one card each with what lies under it (layout.ts and halves.ts give them their places). Pure.
import { FRAME_SPAN, markScale } from "../canvas/avatars/avatar-geometry.ts";
import { avatarSlot, pieceOf, stripWidth, type AvatarOf } from "./avatar-rows.ts";
import type { CardSlot, LayoutViews, Rect } from "./layout.ts";
import { placeCounted, placeUnder, slotOf } from "./slots.ts";

/** The current quest stage in `rect`, in a row whose cards are `card`. */
export function placeStage(views: LayoutViews, rect: Rect, card: { h: number }, out: CardSlot[], peek: number): void {
  const stageEntry = views.questStage.entries[0];
  // The cards attached to or captured under the quest stage are one counted peek whether or not the table stacks what lies under a card (Grabbed by Spiders on Beneath the Sands, a Condition on the main quest): the peek hangs below the stage within the room the sideways card leaves
  // in its row, half of what the staging card is taller by, so it stays short of the active location's column. A tap on it opens the attachment.
  if (stageEntry) {
    placeCounted(stageEntry, "questStage", rect, out, Math.min(peek, Math.max(0, (card.h - rect.h) / 2)), true);
    out.push(slotOf(stageEntry.card, "questStage", "card", rect, true));
  }
}

/** What the active location's drawing depends on: the Avatars look's footing of a card (null in the Cards look) and its unit, the height of the band it stands in, and whether the cards under it are one counted peek. */
export type LocationLook = { of: AvatarOf | null; unit: number; scale: number; band: number; counted: boolean };

/** The active location, and the second one while the game has it, each in its place of `at`. */
export function placeLocations(views: LayoutViews, at: { activeLocation: Rect; secondActiveLocation: Rect }, look: LocationLook, out: CardSlot[], peek: number): void {
  for (const [id, rect] of [["activeLocation", at.activeLocation], ["secondActiveLocation", at.secondActiveLocation]] as const) {
    const entry = views[id].entries[0];
    if (!entry) continue;
    // In Avatars the active location is its frame's box in the column's place, as wide as the place and centred in the engagement row; the strip is the full one when the box is wide enough for it.
    const footing = look.of ? look.of(entry.card) : null;
    const fitUnit = footing ? Math.min(rect.w, look.unit) / FRAME_SPAN[footing.kind] : 0;
    const shown = footing ? pieceOf(footing, { strip: stripWidth("full", footing.stats, markScale(fitUnit, look.scale)) <= rect.w ? "full" : "small", unit: fitUnit }, look.scale) : null;
    const box = shown ? shown.box : null;
    const place: Rect = box ? { x: rect.x + (rect.w - box.w) / 2, y: rect.y + Math.max(0, (look.band - box.h) / 2), w: box.w, h: box.h } : rect;
    if (look.counted) placeCounted(entry, id, place, out, peek, false, shown != null);
    else placeUnder(entry, id, place, out, [], peek, shown != null);
    const slot = slotOf(entry.card, id, "card", place);
    out.push(shown ? avatarSlot(slot, shown) : slot);
  }
}
