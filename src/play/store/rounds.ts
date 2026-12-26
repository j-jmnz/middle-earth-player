// Rules: rr.step-1-2, rr.step-7-3, rr.scoring (a score adds 10 for each completed round). The engine steps of the whole game, kept round by round for the Log
// (docs/design-system-table.md, Reading panels): the finished rounds and the round on the table. The table's store folds each accepted intent in (store.ts, keepIntent),
// reopening a save folds each replayed one, and the online session folds each entry of the room's log (src/campaign/online/session). Pure.
import type { EngineStep, ReduceContext, ScenarioState } from "../../rules/engine/reduce.ts";

import { carryHidden, stampHidden, typeIn } from "../readouts/against-the-shadow/blood-steps.ts";
import { stampControl } from "../readouts/against-the-shadow/osgiliath-steps.ts";
import { stampVale } from "../readouts/against-the-shadow/vale-steps.ts";
import { stampBack } from "../readouts/quest-reset.ts";
import { stampCounted } from "./counted.ts";
import { stampVillagers } from "./villager-steps.ts";

/** One round's engine steps, oldest first. Round 0 is the Setup. */
export type RoundLog = { round: number; steps: readonly EngineStep[] };

/** The finished rounds that wrote a step, oldest first, and the steps of the round on the table. */
export type Rounds = { earlier: readonly RoundLog[]; roundSteps: readonly EngineStep[] };

export const NO_ROUNDS: Rounds = { earlier: [], roundSteps: [] };

const ruleOf = (step: EngineStep): string | null => ("cause" in step && step.cause != null && "rule" in step.cause ? step.cause.rule : null);

// Where the new round starts among the steps of a reduce that crossed into it: at the Resource phase's collection or draw, else after the refresh's threat, else at the first step.
function roundStart(steps: readonly EngineStep[]): number {
  const opens = steps.findIndex((step) => ruleOf(step) === "rr.step-1-2" || ruleOf(step) === "rr.step-1-3");
  return opens >= 0 ? opens : steps.findLastIndex((step) => step.kind === "threat" && ruleOf(step) === "rr.step-7-3") + 1;
}

/**
 * The rounds with one more reduce. One that crosses into a new round gives its steps up to the end of the round to the round it finished and starts the
 * list again with the rest. With `ctx` each quest step also keeps the stat the quest counted (counted.ts).
 */
export function nextRounds(kept: Rounds, before: ScenarioState, after: ScenarioState, steps: readonly EngineStep[], ctx?: ReduceContext): Rounds {
  const crossed = after.round !== before.round;
  const told =
    steps.length === 0
      ? steps
      : stampVale(stampHidden(stampControl(stampVillagers(stampCounted(stampBack(steps, before, after), before, ctx), before, after), before, after), before, after, ctx ? typeIn(after, ctx.cards) : undefined), before);
  // The same list when nothing was told, so the Log does not rebuild. Never `kept` itself: the store passes its whole state.
  if (!crossed) return { earlier: kept.earlier, roundSteps: told.length === 0 ? kept.roundSteps : [...kept.roundSteps, ...told] };
  const at = roundStart(told);
  const finished = [...kept.roundSteps, ...told.slice(0, at)];
  return { earlier: finished.length > 0 ? [...kept.earlier, { round: before.round, steps: finished }] : kept.earlier, roundSteps: told.slice(at) };
}

/** The fold as the online session calls it for each entry of the room's log, with the bookkeeping step of a hidden card's move (carryHidden) that the table's own store adds before it. */
export function foldRounds(kept: Rounds, before: ScenarioState, after: ScenarioState, steps: readonly EngineStep[], ctx: ReduceContext): Rounds {
  return nextRounds(kept, before, after, carryHidden(steps, before, after), ctx);
}

/** One round of the Log and the rounds beside it, or null where there is none. */
export type LogPage = RoundLog & { previous: number | null; next: number | null };

/** The page of the Log for the round `viewed`, or for the round being played (`round`) when none is asked for or an Undo took the round asked for away. */
export function logPage(kept: Rounds, round: number, viewed: number | null): LogPage {
  const pages: RoundLog[] = [...kept.earlier, { round, steps: kept.roundSteps }];
  const found = pages.findIndex((page) => page.round === viewed);
  const at = found >= 0 ? found : pages.length - 1;
  const page = pages[at] ?? { round, steps: kept.roundSteps };
  return { ...page, previous: pages[at - 1]?.round ?? null, next: pages[at + 1]?.round ?? null };
}
