// The round's action windows (STOP_POINTS) as the Stops panel lists them (play/chrome/web/stops-panel.tsx): in round order under the phase each belongs to, the attack
// steps of Combat under their own heading. Planning and the quest commit are not windows the table can pass, so they are not here. Titles and notes are rail.ts's.
import { STOP_POINTS } from "../../ui/table-settings.ts";
import { pointNote, pointTitle } from "./rail.ts";

export type StopGroup = { phase: string; heading: string | null; points: readonly string[] };

export const STOP_GROUPS: readonly StopGroup[] = [
  { phase: "Resource", heading: null, points: ["resourceActions"] },
  { phase: "Quest", heading: null, points: ["3.3", "3.4"] },
  { phase: "Travel", heading: null, points: ["4.2"] },
  { phase: "Encounter", heading: null, points: ["5.2", "5.3"] },
  { phase: "Combat", heading: null, points: ["6.2"] },
  { phase: "Combat", heading: "Enemy attacks", points: ["defense", "shadow", "damage", "end"] },
  { phase: "Combat", heading: "Your attacks", points: ["strike"] },
  { phase: "Refresh", heading: null, points: ["7.4"] },
];

export type StopRow = { id: string; title: string; note: string; phase: string; heading: string | null };

/** The panel's rows in round order, each with its title and note from the rail's points. */
export function stopRows(): readonly StopRow[] {
  return STOP_GROUPS.flatMap((group) => group.points.map((id) => ({ id, title: pointTitle(id) ?? id, note: pointNote(id) ?? "", phase: group.phase, heading: group.heading })));
}

/** What a screen reader hears after a row's title: its phase (and attack step), then its note. */
export function stopHint(row: StopRow): string {
  return [row.heading ? `${row.phase}, ${row.heading.toLowerCase()}` : row.phase, row.note].filter(Boolean).join(". ");
}

/** The window the game is at, as the row to mark: the id when it is one of STOP_POINTS, else null. */
export function markedStop(id: string | null | undefined): string | null {
  return id != null && (STOP_POINTS as readonly string[]).includes(id) ? id : null;
}
