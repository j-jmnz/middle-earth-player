// Rules: rr.when, rr.effects (data/rules/entries.json); ledger line 906001:A:2. "While the players are at stage 5b, this card gains: Forced: When the players are instructed to remove any amount of progress from a quest stage, place 1 progress here instead."
//
// The setup card holds the flag `progressRemovalToSelf` while the players are at stage 5b (its record). Each instruction that removes progress from a quest stage then places 1 progress on that card instead,
// whatever the amount and even when the stage holds none (the Forced effect answers the instruction, not a removal: docs/scenarios/the-hobbit/the-battle-of-five-armies.md, Nightmare). The verbs that remove progress from the quest are the ones listed.
import type { Instruction } from "../../../catalog/boundary.ts";

import type { EngineStep } from "../../core/intents.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged, updateCard } from "../../core/state.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { Focus } from "../index.ts";

const REMOVES_FROM_STAGES: ReadonlySet<string> = new Set(["RemoveProgressFromQuest", "RemoveProgressFromStages", "RemoveAllQuestProgress", "RemoveQuestProgress"]);

/** The card that takes the progress in place of a removal now, or null. */
function holder(state: ScenarioState): string | null {
  for (const card of Object.values(state.cards)) if (card.zone === "nightmare" && flagged(state, card.id, "progressRemovalToSelf")) return card.id;
  return null;
}

/** An instruction that removes progress from a quest stage places 1 progress on the holding card instead; null for any other instruction or while no card holds the flag. */
export function redirectRemoval(state: ScenarioState, instruction: Instruction, _focus: Focus, _ctx: ReduceContext, _steps: EngineStep[]): ScenarioState | null {
  if (!REMOVES_FROM_STAGES.has(instruction.verb)) return null;
  const id = holder(state);
  return id == null ? null : updateCard(state, id, { progress: (state.cards[id]?.progress ?? 0) + 1 });
}
