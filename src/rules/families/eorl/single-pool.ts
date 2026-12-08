// Rules: rr.cost, rr.resource-match (data/rules/entries.json); ledger line 301031:A:1.
//
// Decrepit Hovel, "Ally resource costs must be paid from a single hero's resource pool" (docs/scenarios/oaths-of-the-rohirrim/the-aldburg-plot.md, Readings, 301031:A:1): the card's constant holds the table flag `allyOneHero` while it is in play (staging area or active
// location). An ally card is then paid like one with `PayDistinctHeroes` `max: 1` (families/costs/pay.ts distinctRule, player/cost-rules.ts distinctHeroesReason): one pool that holds the whole cost, a hero whose sphere matches (or any hero for a neutral ally).
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { ScenarioState } from "../../core/state.ts";
import { printedOf } from "../../core/printed.ts";
import { flagged } from "../../core/state.ts";

/** Whether the ally card must be paid for from a single hero's pool: a table flag held by Decrepit Hovel while it is in play. */
export function allyOneHero(state: ScenarioState, cardId: string, ctx: ReduceContext): boolean {
  return flagged(state, "table", "allyOneHero") && printedOf(ctx.cards, state.cards[cardId]?.code ?? "").type === "ally";
}
