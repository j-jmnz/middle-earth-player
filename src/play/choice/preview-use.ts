// The cards whose Action the card preview offers a Use button for (card-preview.tsx, `usable`): the cards that glow for an Action in
// the open action window, or that the Actions list holds while it is open. A Use runs the same pick as a tap on the glowing card
// (use-table-choice.ts, `pick`), so the cost and the confirm stay in the dock (user request, 2026-12-16).
import type { Sheet } from "./sheet-types.ts";

const NONE: ReadonlySet<string> = new Set();

/** The instance ids with an Action that can be used now. None while the table peeks at the other seat, where a tap never picks (tray-logic.ts, tapRoute). */
export function usableIds(sheet: Sheet, peeking: boolean): ReadonlySet<string> {
  if (peeking) return NONE;
  if (sheet.kind === "window") return new Set(sheet.triggers.map((option) => option.cardId));
  if (sheet.kind === "trigger" && sheet.timing === "Action") return new Set(sheet.options.map((option) => option.cardId));
  return NONE;
}
