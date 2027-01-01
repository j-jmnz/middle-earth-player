// Whether a swipe up on a hand card shown large does anything (card-preview.tsx; docs/design-system-table.md, The hand in the large view; user request,
// issue #786). It does what a tap on the card does at the table at this moment, asked first without doing it: false where the tap would only show the card, and
// where the tap would send the moment's one answer (One answer, one tap), since a swipe sends no intent. Pure, so a test reads it.
import { pickResult } from "../pick-route.ts";
import { tapTarget } from "../../canvas/hand-copies.ts";
import type { Sheet } from "../sheet-types.ts";
import { tappable, type Choice, type Dock, type TapContext } from "../table-choice.ts";
import { tapRoute } from "../tray-logic.ts";

export type SwipeMoment = { sheet: Sheet; choice: Choice; dock: Dock; table: TapContext; panelOpen: boolean; reader: boolean; peeking: boolean };

export function swipeTaps(at: SwipeMoment, cardId: string): boolean {
  const target = tapTarget(at.table.game, at.sheet, cardId);
  // A card of the open sheet glows while the tray lists it, and a tap on it picks it (use-table-choice.ts, onTap).
  const answers = at.panelOpen && tappable(at.sheet).has(target);
  const route = tapRoute({ panelOpen: at.panelOpen, reader: at.reader, cardId: target, peeking: at.peeking, answers });
  if (route !== "pick") return route === "fold";
  const kind = pickResult(at.sheet, at.choice, target, at.table, at.dock).kind;
  return kind !== "none" && kind !== "primary";
}
