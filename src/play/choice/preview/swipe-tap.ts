// Whether a swipe up on a hand card shown large does anything (card-preview.tsx; docs/design-system-table.md, The hand in the large view; user request,
// issue #786). It does what a tap on the card does at the table at this moment, asked first without doing it: false where the tap would only show the card, and
// where the tap would send the moment's one answer (One answer, one tap), since a swipe sends no intent. Pure, so a test reads it.
import type { ScenarioState } from "../../../rules/core/state.ts";
import { pickResult } from "../pick-route.ts";
import { tapTarget } from "../../canvas/hand-copies.ts";
import type { Sheet } from "../sheet-types.ts";
import { tappable, type Choice, type Dock, type TapContext } from "../table-choice.ts";
import { tapRoute } from "../tray-logic.ts";

export type SwipeMoment = { sheet: Sheet; choice: Choice; dock: Dock; table: TapContext; panelOpen: boolean; responses: boolean; reader: boolean; peeking: boolean };

/**
 * What a tap on a card aims at, for the table's tap (use-table-choice.ts, onTap) and the swipe alike: the card it stands for (a hand copy the engine did not
 * offer stands for the offered one), and whether the open sheet lists that card, so that it glows and a tap picks it with the tray open.
 */
export function tapAim(game: ScenarioState, sheet: Sheet, cardId: string, open: { panelOpen: boolean; responses: boolean }): { target: string; answers: boolean } {
  const target = tapTarget(game, sheet, cardId);
  return { target, answers: (open.responses || open.panelOpen) && tappable(sheet).has(target) };
}

export function swipeTaps(at: SwipeMoment, cardId: string): boolean {
  const { target, answers } = tapAim(at.table.game, at.sheet, cardId, at);
  const route = tapRoute({ panelOpen: at.panelOpen, reader: at.reader, cardId: target, peeking: at.peeking, answers });
  if (route !== "pick") return route === "fold";
  const kind = pickResult(at.sheet, at.choice, target, at.table, at.dock).kind;
  return kind !== "none" && kind !== "primary";
}
