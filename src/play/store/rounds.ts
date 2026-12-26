// Rules: rr.step-1-2, rr.step-7-3, rr.scoring (a score adds 10 for each completed round). The engine steps of the whole game, kept round by round for the Log
// (docs/design-system-table.md, Reading panels): the finished rounds and the round on the table. The table's store folds each accepted intent in (store.ts, keepIntent),
// reopening a save folds each replayed one, and the online session folds each entry of the room's log (src/campaign/online/session). Pure.
import type { EngineStep, ReduceContext, ScenarioState } from "../../rules/engine/reduce.ts";
import { riseOf } from "../../rules/engine/round-rise.ts";

import { carryHidden, stampHidden, typeIn } from "../readouts/against-the-shadow/blood-steps.ts";
import { stampControl } from "../readouts/against-the-shadow/osgiliath-steps.ts";
import { stampVale } from "../readouts/against-the-shadow/vale-steps.ts";
import { stampBack } from "../readouts/quest-reset.ts";
import { stampCounted } from "./counted.ts";
import { hasWords } from "./log.ts";
import { stampVillagers } from "./villager-steps.ts";

/** One round's engine steps, oldest first. Round 0 is the Setup. */
export type RoundLog = { round: number; steps: readonly EngineStep[] };

/** The finished rounds that have a line to read, oldest first, and the steps of the round on the table. */
export type Rounds = { earlier: readonly RoundLog[]; roundSteps: readonly EngineStep[] };

export const NO_ROUNDS: Rounds = { earlier: [], roundSteps: [] };

/**
 * The rounds with one more reduce, given the step list the reduce returned. One that crosses into a new round gives its steps up to the place where the round rose (`riseOf`) to
 * the round it finished, and starts the list again with the rest; a finished round with no line to read is not kept. With `ctx` each quest step also keeps the stat the quest counted (counted.ts).
 */
export function nextRounds(kept: Rounds, before: ScenarioState, after: ScenarioState, steps: readonly EngineStep[], ctx?: ReduceContext): Rounds {
  const crossed = after.round !== before.round;
  const told =
    steps.length === 0
      ? steps
      : stampVale(stampHidden(stampControl(stampVillagers(stampCounted(stampBack(steps, before, after), before, ctx), before, after), before, after), before, after, ctx ? typeIn(after, ctx.cards) : undefined), before);
  // The same list when nothing was told, so the Log does not rebuild. Never `kept` itself: the store passes its whole state.
  if (!crossed) return { earlier: kept.earlier, roundSteps: told.length === 0 ? kept.roundSteps : [...kept.roundSteps, ...told] };
  // The stamps above change steps in place in the list, never their number.
  const at = riseOf(steps) ?? told.length;
  const finished = [...kept.roundSteps, ...told.slice(0, at)];
  return { earlier: hasWords(finished) ? [...kept.earlier, { round: before.round, steps: finished }] : kept.earlier, roundSteps: told.slice(at) };
}

/** The steps of the round a crossing finished, for the banner that sums it up: none when it kept none. */
export function finishedSteps(rounds: Rounds, round: number): readonly EngineStep[] {
  const last = rounds.earlier.at(-1);
  return last?.round === round ? last.steps : [];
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
