// Rules: rr.when, rr.forced, rr.cannot, mec108.side-quests-in-play (data/rules/entries.json); ledger line 904210:A:3.
// A Forced effect with the trigger `questDefeating` ("when this quest is defeated") resolves while the side quest is still in play, before it is added to the victory display: what the quest holds in force (Isolated's "cannot draw") still holds for it.
// Its instructions run at once, without a window, so a record whose condition does not hold does not run and a record with a Pick or a Choose (which needs the player's answer) is refused: it does not run either, and the card test over the authored records fails on one.
// A `ForEachPlayer` wrapper runs the instructions for each living player, the first player first.
import type { Effect, Instruction } from "../../../catalog/boundary.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { runInstruction } from "../../interpret/interpret.ts";
import { holds } from "../../interpret/conditions.ts";
import { effectsOf } from "../../windows/listen.ts";
import { unblanked } from "../attachments/hold.ts";
import { turnOrder } from "../smaug/cards.ts";

const ASKS: ReadonlySet<string> = new Set(["Pick", "Choose"]);

// Whether an instruction, or one inside it, asks the player for an answer.
function asks(instruction: Instruction): boolean {
  if (ASKS.has(instruction.verb)) return true;
  return "instructions" in instruction && Array.isArray(instruction.instructions) && instruction.instructions.some((inner: Instruction) => asks(inner));
}

/** The Forced effects of a side quest that run when it is defeated, in record order: the ones whose condition holds and that need no answer. */
export function defeatingRecords(state: ScenarioState, questId: string, ctx: ReduceContext): Effect[] {
  const code = state.cards[questId]?.code;
  if (!code) return [];
  const scope = { actor: state.firstPlayer, sourceId: questId, returned: 0 };
  // A side quest whose text box is blank has none (rr.blank).
  return unblanked(state, questId, effectsOf(ctx, code), ctx.cards).filter((effect) => effect.timing === "forced" && effect.trigger === "questDefeating" && (effect.condition == null || holds(state, effect.condition, scope, ctx)) && !effect.instructions.some(asks));
}

export function resolveDefeating(state: ScenarioState, questId: string, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  let next = state;
  for (const effect of defeatingRecords(state, questId, ctx)) {
    for (const instruction of effect.instructions) {
      if (instruction.verb !== "ForEachPlayer") {
        next = runInstruction(next, instruction, { seat: next.firstPlayer, sourceId: questId }, ctx, steps);
        continue;
      }
      for (const seat of turnOrder(next)) for (const inner of instruction.instructions) next = runInstruction(next, inner, { seat, sourceId: questId }, ctx, steps);
    }
  }
  return next;
}
