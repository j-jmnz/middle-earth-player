// Rules: rr.travel, rr.cost, alep.loot-piles (data/rules/entries.json).
// "If the players cannot pay the Travel cost, then they cannot travel to that location" (rr.travel) for the two Travel costs of Ambush at Erelas that choose an enemy: Erelas Gates ("Each player must choose an enemy and add the top card of their deck to that enemy's loot pile",
// 300053:A:1) is unpayable while a player has no enemy in play to choose, Erelas Stables ("Return an enemy engaged with a player to the staging area", 300055:A:1) while no enemy is engaged. The hook reads the Pick of the location's own Travel record.
import type { Instruction } from "../../../catalog/boundary.ts";
import { livingSeats } from "../../core/state.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { pickCandidates } from "../../interpret/pick.ts";
import { effectsOf } from "../../windows/listen.ts";

type Pick = Extract<Instruction, { verb: "Pick" }>;

/** The Pick of the location's Travel record that the instruction of a cost uses. */
function travelPick(state: ScenarioState, locationId: string, ctx: ReduceContext): Pick | undefined {
  const code = state.cards[locationId]?.code;
  const lines = effectsOf(ctx, code ?? "").filter((effect) => effect.timing === "travel").flatMap((effect) => effect.instructions);
  for (const line of lines) {
    if (line.verb === "Pick") return line;
    if (line.verb === "ForEachPlayer") {
      const inner = line.instructions.find((instruction): instruction is Pick => instruction.verb === "Pick");
      if (inner) return inner;
    }
  }
  return undefined;
}

/** Whether this instruction of a Travel line is a cost of the loot cards that the players cannot pay now: a cost that chooses an enemy with none to choose. */
export function lootTravelUnpayable(state: ScenarioState, instruction: Instruction, ctx: ReduceContext, locationId: string): boolean {
  const eachPlayer = instruction.verb === "ForEachPlayer" && instruction.instructions.some((inner) => inner.verb === "AddToLootPile");
  const returns = instruction.verb === "ReturnToStaging" && instruction.target.kind === "picked";
  if (!eachPlayer && !returns) return false;
  const pick = travelPick(state, locationId, ctx);
  if (!pick) return false;
  const seats = eachPlayer ? livingSeats(state) : [state.firstPlayer];
  // "An ability's cost cannot be paid if the resolution of its effect does not have the potential to change the game state" (rr.cost): when every deck is empty nothing could be added.
  if (eachPlayer && seats.every((seat) => (state.seats[seat]?.deck.length ?? 0) === 0)) return true;
  return seats.some((seat) => pickCandidates(state, pick.pick, seat, [], locationId, ctx).length === 0);
}
