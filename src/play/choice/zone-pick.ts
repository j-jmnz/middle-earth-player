// The options of a sheet that name a zone of the table and not a card: the staging area a Trap or a Guarded card is played into, or the player's own play area
// (docs/design-system-table.md, A zone as the answer). The canvas outlines the zone and a tap in it picks the option (layout/hits.ts, hitZone).
import { zoneRect, type ZoneRect } from "../layout/hits.ts";
import type { TableLayout } from "../layout/layout.ts";
import type { Sheet } from "./sheet-types.ts";
import type { ZoneId } from "../store/selectors.ts";

export type ZonePick = { id: string; zone: ZoneId };

/** The options of the sheet that are zones, by the id a pick names. */
export function zonePicks(sheet: Sheet): readonly ZonePick[] {
  return sheet.kind === "pick" ? sheet.options.flatMap((item) => (item.zone ? [{ id: item.id, zone: item.zone }] : [])) : [];
}

/** Whether an option is on the table: a card `onTable` finds there, or a zone. */
export function withZones(sheet: Sheet, onTable: (cardId: string) => boolean): (id: string) => boolean {
  const zones = new Set(zonePicks(sheet).map((item) => item.id));
  return zones.size === 0 ? onTable : (id) => zones.has(id) || onTable(id);
}

/** Where the zones lie on the drawn table, for the outline and the tap. */
export function zoneRects(layout: TableLayout, picks: readonly ZonePick[]): readonly ZoneRect[] {
  return picks.map((item) => ({ ...item, ...zoneRect(layout, item.zone) }));
}
