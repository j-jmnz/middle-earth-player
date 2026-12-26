// Rules: rr.step-1-2, rr.step-7-3, rr.scoring (a score adds 10 for each completed round). The engine steps of the whole game, kept round by round for the Log
// (docs/design-system-table.md, Reading panels): the finished rounds and the round on the table. The table's store folds each accepted intent in (store.ts, keepIntent),
// reopening a save folds each replayed one, and the online session folds each entry of the room's log (src/campaign/online/session). Pure.
import type { EngineStep, PlayerIntent, ReduceContext, ScenarioState } from "../../../rules/engine/reduce.ts";
import { riseOf } from "../../../rules/engine/step-notes.ts";

import { carryHidden, stampHidden, typeIn } from "../../readouts/against-the-shadow/blood-steps.ts";
import { stampControl } from "../../readouts/against-the-shadow/osgiliath-steps.ts";
import { stampVale } from "../../readouts/against-the-shadow/vale-steps.ts";
import { stampBack } from "../../readouts/quest-reset.ts";
import { stampCounted } from "../counted.ts";
import { stampFirst } from "../first-player.ts";
import { hasWords } from "./log.ts";
import { listedMove, NO_NOTES, placed, type RoundNotes } from "./round-notes.ts";
import { stampVillagers } from "../villager-steps.ts";

/** One round's engine steps, oldest first, and what the Log keeps beside them (none for a list made without the fold). Round 0 is the Setup. */
export type RoundLog = { round: number; steps: readonly EngineStep[]; notes?: RoundNotes };

/** The finished rounds that have a line to read, oldest first, and the steps and notes of the round on the table. */
export type Rounds = { earlier: readonly RoundLog[]; roundSteps: readonly EngineStep[]; roundNotes?: RoundNotes };

export const NO_ROUNDS: Rounds = { earlier: [], roundSteps: [] };

// The steps as the Log keeps them: with what no engine step tells (each scenario's stamp, read from the tables before and after them) and, with `ctx`, the stat each quest counted (counted.ts).
function told(steps: readonly EngineStep[], before: ScenarioState, after: ScenarioState, ctx?: ReduceContext): readonly EngineStep[] {
  if (steps.length === 0) return steps;
  const counted = stampCounted(stampBack(steps, before, after), before, ctx);
  const stamped = stampVale(stampHidden(stampControl(stampVillagers(counted, before, after), before, after), before, after, ctx ? typeIn(after, ctx.cards) : undefined), before);
  return stampFirst(stamped, before, after);
}

/**
 * The rounds with one more reduce, given the step list the reduce returned and the intent it answered. One that crosses into a new round is read as two moves, up to the place where the
 * round rose (`riseOf`) and from there: the first is the round's it finished, the second starts the list again. A finished round with no line to read is not kept.
 */
export function nextRounds(kept: Rounds, before: ScenarioState, after: ScenarioState, steps: readonly EngineStep[], ctx?: ReduceContext, intent: PlayerIntent | null = null): Rounds {
  const noted = kept.roundNotes ?? NO_NOTES;
  // A record that starts here (a new game, a table repaired from the host's copy) starts its round here.
  const held: RoundNotes = noted.start || kept.roundSteps.length > 0 ? noted : { ...noted, start: before };
  const move = listedMove(intent, before, kept.roundSteps.length, ctx);
  const moves = move ? [...held.moves, move] : held.moves;
  if (after.round === before.round) {
    // The same lists when nothing was told, so the Log does not rebuild. Never `kept` itself: the store passes its whole state.
    if (steps.length === 0 && !move) return { earlier: kept.earlier, roundSteps: kept.roundSteps, roundNotes: held };
    const { places, sets } = placed(steps, 0, steps.length, before, kept.roundSteps.length, ctx);
    const roundSteps = steps.length === 0 ? kept.roundSteps : [...kept.roundSteps, ...told(steps, before, after, ctx)];
    return { earlier: kept.earlier, roundSteps, roundNotes: { ...held, moves, places: [...held.places, ...places], sets: [...held.sets, ...sets] } };
  }
  const { at, table } = riseOf(steps) ?? { at: steps.length, table: after };
  const finished = [...kept.roundSteps, ...told(steps.slice(0, at), before, table, ctx)];
  const ended = placed(steps, 0, at, before, kept.roundSteps.length, ctx);
  const notes: RoundNotes = { ...held, moves, places: [...held.places, ...ended.places], sets: [...held.sets, ...ended.sets], end: table };
  return {
    earlier: hasWords(finished) || moves.length > 0 ? [...kept.earlier, { round: before.round, steps: finished, notes }] : kept.earlier,
    roundSteps: told(steps.slice(at), table, after, ctx),
    roundNotes: { ...NO_NOTES, start: table, ...placed(steps, at, steps.length, table, 0, ctx) },
  };
}

/** The rounds alone, of a state that holds more: with `roundNotes` always named, so spreading them over a store's state leaves none of an older round's. */
export const roundsOf = (kept: { earlier: Rounds["earlier"]; roundSteps: Rounds["roundSteps"]; roundNotes?: RoundNotes | undefined }): Required<Rounds> => ({ earlier: kept.earlier, roundSteps: kept.roundSteps, roundNotes: kept.roundNotes ?? NO_NOTES });

/** The steps of the round a crossing finished, for the banner that sums it up: none when it kept none. */
export function finishedSteps(rounds: Rounds, round: number): readonly EngineStep[] {
  const last = rounds.earlier.at(-1);
  return last?.round === round ? last.steps : [];
}

/** The round a move finished, for its moment: its steps and the table it left (never the next round's threat). */
export const finishedRound = (rounds: Rounds, before: ScenarioState, after: ScenarioState, steps: readonly EngineStep[]): { round: number; steps: readonly EngineStep[]; table: ScenarioState } => ({
  round: before.round,
  steps: finishedSteps(rounds, before.round),
  table: riseOf(steps)?.table ?? after,
});

/** The fold as the online session calls it for each entry of the room's log, with the bookkeeping step of a hidden card's move (carryHidden) that the table's own store adds before it. */
export function foldRounds(kept: Rounds, before: ScenarioState, after: ScenarioState, steps: readonly EngineStep[], ctx: ReduceContext, intent: PlayerIntent | null = null): Rounds {
  return nextRounds(kept, before, after, carryHidden(steps, before, after), ctx, intent);
}

/** One round of the Log and the rounds beside it, or null where there is none. */
export type LogPage = RoundLog & { previous: number | null; next: number | null };

/** The page of the Log for the round `viewed`, or for the round being played (`round`) when none is asked for or an Undo took the round asked for away. */
export function logPage(kept: Rounds, round: number, viewed: number | null): LogPage {
  const now: RoundLog = { round, steps: kept.roundSteps, ...(kept.roundNotes ? { notes: kept.roundNotes } : {}) };
  const pages: RoundLog[] = [...kept.earlier, now];
  const found = pages.findIndex((page) => page.round === viewed);
  const at = found >= 0 ? found : pages.length - 1;
  const page = pages[at] ?? now;
  return { ...page, previous: pages[at - 1]?.round ?? null, next: pages[at + 1]?.round ?? null };
}
