// Rules: alep.caves-adjacent-connected, alep.search-this-cave (data/rules/entries.json); ledger lines 304117:A:1, 304141:A:2. The amounts of the caves' lines: `connectedCaves` the caves connected to the acting player's cave, `cluesInPlay` the clue cards attached to caves.
import type { Amount } from "../../../../catalog/boundary.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import type { AmountScope } from "../../../interpret/amounts.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { caveOfSeat, connectedTo } from "./map.ts";

/** The value of the family's amounts, or null for any other. */
export function cavesAmount(state: ScenarioState, amount: Exclude<Amount, number>, scope: AmountScope, ctx: ReduceContext): number | null {
  if (amount.connectedCaves === true) {
    const here = caveOfSeat(state, scope.actor);
    return here ? connectedTo(state, ctx.cards, here).length : 0;
  }
  if (amount.cluesInPlay === true) {
    const caves = new Set(state.caves?.cells ?? []);
    return Object.values(state.cards).filter((card) => card.zone === "under" && card.host != null && caves.has(card.host) && (printedOf(ctx.cards, card.code).keywords.clueCave != null || printedOf(ctx.cards, card.code).type === "objective")).length;
  }
  return null;
}
