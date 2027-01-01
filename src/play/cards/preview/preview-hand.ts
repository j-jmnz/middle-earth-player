// The hand a card shown large is one of (card-preview.tsx; docs/design-system-table.md, The hand in the large view; user request, issue #786): the cards the
// table draws in the shown seat's hand, in the order it draws them, so a step shows no card the table does not. Pure, so a test reads it.
import type { ScenarioState } from "../../../rules/core/state.ts";
import { inHandOrder, orderOf, type HandOrders } from "../../store/hand-order.ts";
import { handHidden } from "../../store/peek.ts";
import { shownSeat } from "../../store/selectors.ts";

export type HandView = { game: ScenarioState; viewedSeat: number | null; mySeat: number | null; spectating: boolean; openHands: boolean; handOrders: HandOrders };

/** The shown seat's hand as the table draws it: the same list the canvas reads (table-canvas-views.ts), empty while it is hidden. */
export function drawnHand(view: HandView): readonly string[] {
  const seat = shownSeat(view.game, view.viewedSeat, view.mySeat);
  if (handHidden(view.mySeat, seat, view.openHands, view.spectating)) return [];
  const hand = (view.game.seats[seat]?.hand ?? []).filter((id) => view.game.cards[id] != null);
  return inHandOrder(hand, orderOf(view.handOrders, seat), (id) => id);
}

/** What the card preview needs of a hand card: its place among the drawn hand, the step to a neighbour, and what a swipe up does (null: nothing). */
export type PreviewHand = { at: number; count: number; onStep: (by: number) => void; onPlay: (() => void) | null };
