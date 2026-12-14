// The table's notice that suggests Portraits on a crowded table (docs/design-system-table.md, Avatars). In the Full cards look, when the layout says the table is crowded (layout.ts, `crowded`: a row
// folded into "+n More", or the play area at the smallest cards it allows), a short notice offers the Portraits look. Pure rules of when it may open and what its answers record; the notice is portraits-notice.tsx.
import type { TableSettings, TableLookOption } from "../../ui/table-settings.ts";

/** The notice's words. */
export const HINT_TEXT = "The table is crowded. Portraits shows each card in play as its picture with its stats.";
export const HINT_TRY = "Try Portraits";
export const HINT_LATER = "Not now";

/** How many games the player may answer Not now before the notice stops for good. */
export const NOT_NOW_LIMIT = 3;

export type HintRecord = TableSettings["portraitsHint"];

/** Whether the notice may still be offered: in the Full cards look, not after Try Portraits, and not after Not now in three games. */
export function mayOffer(record: HintRecord, look: TableLookOption): boolean {
  return look === "cards" && !record.tried && record.notNow < NOT_NOW_LIMIT;
}

/** The record after the player answers Not now in a game. */
export function notNow(record: HintRecord): HintRecord {
  return { ...record, notNow: record.notNow + 1 };
}

/** The record after the player taps Try Portraits: never offered again. */
export function tried(record: HintRecord): HintRecord {
  return { ...record, tried: true };
}

/** Whether the notice opens now: it is offered, the layout says the table is crowded, it was not shown in this game, and the table is at a quiet moment (no spotlight, no panel or reading layer, a plain window with no choice open). */
export function opensNow(facts: { offer: boolean; crowded: boolean; shown: boolean; quiet: boolean }): boolean {
  return facts.offer && facts.crowded && !facts.shown && facts.quiet;
}

/** What Try Portraits changes: the look is Portraits at once, in the same game, and the notice never comes back. */
export function tryChange(record: HintRecord): Pick<TableSettings, "tableLook" | "portraitsHint"> {
  return { tableLook: "avatars", portraitsHint: tried(record) };
}

/** What Not now changes: one more game answered, the look stays. */
export function laterChange(record: HintRecord): Pick<TableSettings, "portraitsHint"> {
  return { portraitsHint: notNow(record) };
}
