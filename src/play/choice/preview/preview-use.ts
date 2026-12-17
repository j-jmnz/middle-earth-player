// The Use button of the card preview (card-preview.tsx, `usable` and `onUse`; the hook is use-preview-use.ts): the cards that glow for an Action in the open action window,
// or that the Actions list holds while it is open, and what a Use does. A peek at the other seat keeps it: there a tap only opens the preview
// (tray-logic.ts, tapRoute), so Use is the way to an Action the acting seat may use on the other seat's card (Éowyn's "may be triggered by each
// player", 01007:A:1). A device that only watches (a spectator, or an online player while the other seat decides: store.ts, `watching`) gets none. In an action window it opens the card's own Action sheet, as a tap
// on a glowing card that is only usable does: never the commit or the play a tap on the same card would start first (table-choice.ts, tap).
// In the Actions list it picks the card's row as a tap does. The cost and the confirm stay in the dock (user request, 2026-12-16).
import type { ScenarioState } from "../../../rules/engine/reduce.ts";
import { cardTriggerSheet } from "../bar-sheets.ts";
import type { Sheet, SheetNames } from "../sheet-types.ts";

const NONE: ReadonlySet<string> = new Set();

export type PreviewUse = { usable: ReadonlySet<string>; onUse: (cardId: string) => void };

/** Whether the preview offers Use on this device: not while it only watches, whichever seat it shows (a peek keeps Use). */
export const offersUse = (view: { viewedSeat: number | null; watching: boolean }): boolean => !view.watching;

/** The instance ids with an Action the acting seat can use now, wherever the card lies: the shown seat's area or, during a peek, the other seat's. None on a device that only watches. */
export function usableIds(sheet: Sheet, watching: boolean): ReadonlySet<string> {
  if (watching) return NONE;
  if (sheet.kind === "window") return new Set(sheet.triggers.map((option) => option.cardId));
  if (sheet.kind === "trigger" && sheet.timing === "Action") return new Set(sheet.options.map((option) => option.cardId));
  return NONE;
}

/** The sheet a Use opens in an action window: the card's Actions alone. Null elsewhere: the Actions list's own pick answers it. */
export function actionSheetOf(sheet: Sheet, game: ScenarioState, names: SheetNames, cardId: string): Sheet | null {
  return sheet.kind === "window" ? cardTriggerSheet(game, names, sheet.triggers, cardId) : null;
}
