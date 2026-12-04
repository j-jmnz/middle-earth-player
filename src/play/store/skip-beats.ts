// Rules: rr.framework-steps (data/rules/entries.json). The phases a move passed over because a card skipped them (issue #402): stage 2A of
// Breaking of the Fellowship skips the travel phase (142062:A:1), its stage 1B the encounter phase (142061:B:1), The Argonath the combat phase
// while it is the active location (142075:A:2). The engine goes on to the next phase and writes no step for the one it left out, so the banner
// reads it from the two states: a phase of the round between the one the move began in and the one it reached, left out by a skip flag of the
// table in force (rules/engine/machine.ts, rules/windows/pass.ts). In one round that is the state after the move: the move that reveals stage 2A can
// also pass the travel phase it skips, so the flag is only there, and the move that leaves stage 1B takes 1B's encounter skip with it. Pure; state-beats.ts
// adds them to the moment.
import { modifierActive, type Modifier, type ScenarioState } from "../../rules/core/state.ts";

import { phaseIndex, ROUND_PHASES } from "../phases/rail.ts";
import { SKIPPED_PHASE } from "../words/table-flags.ts";

/** A phase a move passed over, and the flag that skipped it. */
export type Skipped = { phase: string; flag: Modifier };

// The skip flag in force in `state` that leaves out `phase`, if any.
function skipOf(state: ScenarioState, phase: string): Modifier | undefined {
  return state.modifiers.find((modifier) => modifier.instanceId === "table" && modifier.amount > 0 && SKIPPED_PHASE[modifier.stat] === phase && modifierActive(state, modifier));
}

/**
 * The phases of the round that a move from `before` to `after` passed over with a skip flag in force: those after the phase it began in, up to the
 * one it reached. In one round the flags are `after`'s (the move may set one, or take its card away); across into the next, the old round's phases read
 * `before`'s flags (they end with the round) and the new round's `after`'s. None when the move went back (Undo).
 */
export function skippedBy(before: ScenarioState, after: ScenarioState): Skipped[] {
  const from = phaseIndex(before);
  const to = phaseIndex(after);
  const passed = (state: ScenarioState, start: number, end: number): Skipped[] =>
    ROUND_PHASES.slice(Math.max(start, 0), Math.max(end, 0)).flatMap((phase) => {
      const flag = skipOf(state, phase);
      return flag ? [{ phase, flag }] : [];
    });
  if (after.round === before.round) return to > from ? passed(after, from + 1, to) : [];
  if (after.round === before.round + 1) return [...passed(before, from + 1, ROUND_PHASES.length), ...passed(after, 0, to)];
  return [];
}

/** The banner's words for a skipped phase: the title ("Travel phase skipped") and the line that names the card ("The Company Divided skips it this round"). */
export function skipWords(skipped: Skipped, nameOf: (cardId: string) => string): { title: string; line: string } {
  const by = skipped.flag.sourceId === "table" ? "A card effect" : nameOf(skipped.flag.sourceId);
  return { title: `${skipped.phase} phase skipped`, line: `${by} skips it${skipped.flag.until === "endOfRound" ? " this round" : ""}` };
}
