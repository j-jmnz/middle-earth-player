// Rules: rr.when, rr.forced, rr.cannot, mec108.side-quests-in-play (data/rules/entries.json); ledger line 904210:A:3.
// A Forced effect with the trigger `questDefeating` ("when this quest is defeated") resolves while the side quest is still in play, before it is added to the victory display: what the quest holds in force (Isolated's "cannot draw") still holds for it.
// Its instructions run at once, without a window: a `ForEachPlayer` wrapper runs them for each living player, the first player first.
import type { EngineStep } from "../../core/intents.ts";
import { livingSeats, type ScenarioState } from "../../core/state.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { runInstruction } from "../../interpret/interpret.ts";
import { effectsOf } from "../../windows/listen.ts";

export function resolveDefeating(state: ScenarioState, questId: string, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const code = state.cards[questId]?.code;
  if (!code) return state;
  let next = state;
  for (const effect of effectsOf(ctx, code)) {
    if (effect.timing !== "forced" || effect.trigger !== "questDefeating") continue;
    for (const instruction of effect.instructions) {
      if (instruction.verb !== "ForEachPlayer") {
        next = runInstruction(next, instruction, { seat: next.firstPlayer, sourceId: questId }, ctx, steps);
        continue;
      }
      const seats = livingSeats(next);
      const from = Math.max(0, seats.indexOf(next.firstPlayer));
      for (const seat of [...seats.slice(from), ...seats.slice(0, from)]) for (const inner of instruction.instructions) next = runInstruction(next, inner, { seat, sourceId: questId }, ctx, steps);
    }
  }
  return next;
}
