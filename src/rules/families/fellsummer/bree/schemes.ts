// Rules: alep.turncoat-characters, rr.first-player, rr.the-letter-x (data/rules/entries.json); ledger line 308012:A:1.
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { ScenarioState } from "../../../core/state.ts";
import type { Focus } from "../../../interpret/family-manifest.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { pickCandidates } from "../../../interpret/pick.ts";
import { askTarget } from "../../../windows/choices.ts";
import { turnCard } from "../../alep-standalone/mirror/ring.ts";

/** BreeTurnCostliest: the seat's ally of the highest printed cost gains turncoat; a turned one is an enemy and no longer offered, and the first player picks among a tie. */
export function turnCostliest(state: ScenarioState, instruction: InstructionOf<"BreeTurnCostliest">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const seat = instruction.seat ?? focus.seat;
  const options = pickCandidates(state, { type: "ally", control: "you", highestCost: true }, seat, [], focus.sourceId, ctx);
  const chosen = focus.chosen ?? (options.length === 1 ? options[0] : undefined);
  if (chosen) return turnCard(state, chosen, ctx, steps);
  return options.length === 0 ? state : askTarget(state, { instruction: { ...instruction, seat }, seat: state.firstPlayer, chosen: null }, options);
}
