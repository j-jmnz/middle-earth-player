// Rules: rr.engaged, rr.modifiers (data/rules/entries.json); ledger lines 306208:B:1, 306196:A:2 (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md, Grimrede; alep.faq-306194).
// What the table of Blood in the Isen does on its own for Grimrede, who holds `engagesFirst` in stage 2B: he engages the first player whenever he is not engaged with the first player.
import type { EngineStep } from "../../../core/intents.ts";
import { gameReads } from "../../../core/game-reads.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { flagged, inPlay, livingSeats } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { engageWith } from "../../../quest/quest.ts";

/** The settle step: each enemy that holds `engagesFirst` is engaged with the first player, from the staging area or from another player. Nothing changes while no card in play reads the flag. */
export function engageFirstSweep(state: ScenarioState, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  if (state.modifiers.length === 0 || !gameReads(state, ctx, '"engagesFirst"')) return state;
  const first = livingSeats(state)[0];
  if (first == null) return state;
  let next = state;
  for (const card of Object.values(state.cards)) {
    if (!inPlay(card.zone) || !flagged(next, card.id, "engagesFirst")) continue;
    if (card.zone === "staging" || (card.zone === "engaged" && card.controller !== first)) next = engageWith(next, first, card.id, steps);
  }
  return next;
}
