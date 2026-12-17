// The seat threat dials of an online table as places a Point can name (docs/design-system-table.md, Live signals). The top bar's dials publish their rects (`publish`) and a long press on a seat's dial (`hold`) asks the layer for the
// place menu there, as a long press on a pile does: the layer finds the dial under the point and offers Point at this place. A spectator has no `hold`: it sends no signal.
import type { SpotRect } from "../../../play/layout/spots";
import { attentionOf } from "../../../play/store/attention";
import { placesOf, publishDials } from "../../../play/store/spot-reads";
import type { TableStore } from "../../../play/store/store";

/** A long press on the dial of `seat`: the point just above the foot of its rect, so the menu opens at the canvas's top edge under it. Nothing for a dial the bar has not published. */
export function holdDial(table: TableStore, seat: number): void {
  const place = placesOf(table).spots.find((one) => one.spot === `threat:${seat}`);
  if (place) attentionOf(table).hold(place.rect.x + place.rect.w / 2, place.rect.y + place.rect.h - 1);
}

export function dialPoints(table: TableStore, spectating: boolean): { publish: (spots: readonly SpotRect[]) => void; hold?: (seat: number) => void } {
  return { publish: (spots) => publishDials(table, spots), ...(spectating ? {} : { hold: (seat: number) => holdDial(table, seat) }) };
}
