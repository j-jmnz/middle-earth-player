// Rules: mec108.time-x, rr.objective-cards (data/rules/entries.json); ledger lines 303097:A:1, 303098:A:1, 303099:A:1, 303100:A:1 (docs/scenarios/oaths-of-the-rohirrim/the-gap-of-rohan.md, Gálmód and the Escort).
// Gálmód is an objective the Setup adds, never revealed, so the Time X keyword (families/angmar/time.ts) puts no counter on him: the Setup and the quest stages put them on with this verb. The removal at the end of each refresh phase,
// the loss on the last counter and Dunlending Rearguard's removal are the Time X engine's own.
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import { updateCard, inPlay, type ScenarioState } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { timeOf } from "../../angmar/time.ts";
import type { Focus } from "../../index.ts";

/** AddTimeCounters: `amount` time counters go on the card in play with this code, the printed Time X when `amount` is left out. A card with no Time record, or none in play, takes none. */
export function addTimeCounters(state: ScenarioState, instruction: InstructionOf<"AddTimeCounters">, _focus: Focus, ctx: ReduceContext): ScenarioState {
  const card = Object.values(state.cards).find((candidate) => candidate.code === instruction.code && inPlay(candidate.zone));
  const printed = timeOf(ctx, instruction.code);
  if (!card || printed == null) return state;
  return updateCard(state, card.id, { resources: card.resources + (instruction.amount ?? printed) });
}
