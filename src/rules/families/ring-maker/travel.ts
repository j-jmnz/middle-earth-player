// Rules: rr.travel, rm.the-orcs-search (data/rules/entries.json); ledger lines 903504:A:2, 903505:A:3. A Travel cost that needs a card the players may not find cannot be paid, and the location cannot be traveled to (rr.travel).
import type { Instruction } from "../../../catalog/boundary.ts";

import type { ScenarioState } from "../../core/state.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { pickCandidates } from "../../interpret/pick.ts";

/** "Place 2 damage on an Ost-in-Edhil location in play to travel here" (903504:A:2) and "place a card from his hand facedown underneath The Orcs' Search to travel here" (903505:A:3): the Pick before the cost must find a card. */
export function travelUnpayable(state: ScenarioState, instruction: Instruction, ctx: ReduceContext, locationId: string): boolean {
  const cost = instruction.verb === "PlaceCardUnder" || (instruction.verb === "DamageCard" && instruction.target === "picked");
  if (!cost) return false;
  const code = state.cards[locationId]?.code;
  const pick = ctx.effects.filter((effect) => effect.cardCode === code && effect.timing === "travel").flatMap((effect) => effect.instructions).find((other) => other.verb === "Pick");
  return pick?.verb === "Pick" && pickCandidates(state, pick.pick, state.activeSeat, [], locationId, ctx).length === 0;
}
