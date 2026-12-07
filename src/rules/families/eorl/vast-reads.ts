// Rules: alep.vast, rr.travel (data/rules/entries.json); ledger lines 300021:A:2 to 300026:A:2, 300081:A:1, 300082:A:1.
// The travel the Horse Thieves' Hovel and the Horse Lord's Lodge force (docs/scenarios/oaths-of-the-rohirrim/the-horse-lords-ire.md, Readings) ("When faced with the option to travel, the players must travel to a non-vast location"): while the table holds `mustTravelNonVast`, the players must travel to one of the non-vast locations in the staging area.
import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged } from "../../core/state.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { isVast } from "./vast.ts";

/** The locations the players must travel to now: the non-vast locations in the staging area while the table holds `mustTravelNonVast`; none otherwise (the travel then is free, and with none staged no one is forced). */
export function nonVastTravel(state: ScenarioState, ctx: ReduceContext): readonly string[] {
  if (!flagged(state, "table", "mustTravelNonVast")) return [];
  return state.staging.filter((id) => state.cards[id]?.zone === "staging" && printedOf(ctx.cards, state.cards[id]?.code ?? "").type === "location" && !isVast(state, id, ctx));
}
