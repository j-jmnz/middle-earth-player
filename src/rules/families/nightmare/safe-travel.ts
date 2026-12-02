// Rules: rr.travel, mec108.safe, rr.first-player (data/rules/entries.json); ledger lines 904203:A:1, 904205:A:1, 904207:A:1.
// The extra costs the Across the Ettenmoors Nightmare cards put on traveling to a location with the Safe keyword. A card holds a constant marker (`SafeTravelCost`); when the players travel to a safe location the steps of the cards in play that hold one come after
// the location's own Travel lines (grantedTravel, families/grapple/travel.ts). A module of its own that imports no combat code, so the travel code can read it; the steps that attack are in nightmare/safe-steps.ts.
import type { Instruction } from "../../../catalog/boundary.ts";

import { constantInstructions } from "../../interpret/constant-records.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { ScenarioState } from "../../core/state.ts";
import { isSafeLocation } from "../angmar/safe.ts";

const FIRST_PLAYER_CHOOSES: Instruction = { verb: "Pick", pick: { type: "player", control: "any", who: "firstPlayer" } };

/** The steps of the extra Travel costs of the cards in play, for a location: none unless it is a safe location. A card in the staging area that is engaged by a player the first player picks (one already engaged has paid), an engaged card that attacks the player it is engaged with, and the resources each player spends, the total of every card's. */
export function safeTravelCosts(state: ScenarioState, locationId: string, ctx: ReduceContext): readonly Instruction[] {
  if (!isSafeLocation(state, locationId, ctx)) return [];
  const steps: Instruction[] = [];
  let spend = 0;
  for (const { source, instruction } of constantInstructions(state, ctx)) {
    if (instruction.verb !== "SafeTravelCost") continue;
    if (instruction.cost === "spend") spend += instruction.amount ?? 1;
    else if (instruction.cost === "engage" && source.zone === "staging") steps.push(FIRST_PLAYER_CHOOSES, { verb: "SafeTravelCost", cost: "engage", cardId: source.id });
    else if (instruction.cost === "attack" && source.zone === "engaged") steps.push({ verb: "SafeTravelCost", cost: "attack", cardId: source.id });
  }
  return spend > 0 ? [...steps, { verb: "EachPlayerSpends", amount: spend }] : steps;
}
