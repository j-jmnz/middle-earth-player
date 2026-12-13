// Rules: ledger line 501032:A:2. The amounts of the Middle-earth Map cards: `handMost`, the greatest number of cards in any player's hand (Dunlending Warband's X).
import type { Amount } from "../../../../catalog/boundary.ts";
import type { ScenarioState } from "../../../core/state.ts";

/** The amount `handMost`, or null when the amount is not the family's. */
export function handMostAmount(state: ScenarioState, amount: Exclude<Amount, number>): number | null {
  if (!amount.handMost) return null;
  return Math.max(0, ...state.seats.filter((seat) => seat != null).map((seat) => seat.hand.length));
}
