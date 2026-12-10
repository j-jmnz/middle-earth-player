// Rules: rr.printed, rr.ownership-and-control (data/rules/entries.json); ledger lines 306193:A:2, 306193:B:2 (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md, The Fords objective).
// The amount of the Narrow Crossing check: the printed cost of the cards in play the player controls, less the tokens on the Fords objective.
import type { Amount } from "../../../../catalog/boundary.ts";
import { isPlayerType, printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { inPlayerArea } from "../../../core/state.ts";
import type { AmountScope } from "../../../interpret/amounts.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { fordsOf } from "./fords.ts";

/** The printed cost the seat controls in play: a hero has none and a printed X cost counts 0. Only a card under the seat's control counts, never one in a hand, deck or discard pile. */
export function controlledCost(state: ScenarioState, seat: number, ctx: ReduceContext): number {
  let total = 0;
  for (const card of Object.values(state.cards)) {
    const printed = printedOf(ctx.cards, card.code);
    // A player card the seat controls in its play area, or a player side quest in the staging area; an encounter card carries its revealing seat and counts for nobody.
    if (card.controller !== seat || !isPlayerType(printed) || !(inPlayerArea(card) || (card.zone === "staging" && printed.type === "player-side-quest"))) continue;
    if (printed.type !== "hero" && !printed.costX) total += printed.cost ?? 0;
  }
  return total;
}

/** The value of the family's amounts, or null for any other. */
export function isenAmount(state: ScenarioState, amount: Exclude<Amount, number>, scope: AmountScope, ctx: ReduceContext): number | null {
  if (amount.fordsShortfall !== true) return null;
  return Math.max(0, controlledCost(state, scope.actor, ctx) - (fordsOf(state)?.resources ?? 0));
}
