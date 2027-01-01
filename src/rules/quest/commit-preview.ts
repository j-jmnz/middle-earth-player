// Rules: rr.step-3-2, rr.constant-ability, rr.modifiers (data/rules/entries.json).
//
// The state as the rules read it once the characters named are committed to the quest, for a number shown before the commit is sent:
// they are committed, they are exhausted unless one does not exhaust to commit, the round's record of who committed notes them (a card
// that asks "has not committed to the quest this round", 303082:A:2), and the constant effects are read again, so a card that
// holds "while committed", counts the committed or the uncommitted characters, or does not count its Willpower is read as it will be.
// It holds nothing a player still has to choose or cannot see: no Forced effect or Response to the commit, and no card discarded at
// random to pay for it (08096:B:3). The state given is not changed.
import type { ReduceContext } from "../interpret/interpret.ts";
import { noteEvent } from "../families/costs/pay.ts";
import { syncConstants } from "../interpret/constants.ts";
import { flagged, updateCards, type ScenarioState } from "../core/state.ts";

export function committedPreview(state: ScenarioState, cardIds: readonly string[], ctx: ReduceContext): ScenarioState {
  if (cardIds.length === 0) return state;
  const committed = updateCards(state, cardIds.map((id) => [id, flagged(state, id, "noExhaustQuest") ? { committed: true } : { committed: true, exhausted: true }]));
  const noted = cardIds.reduce((next, cardId) => noteEvent(next, { trigger: "committed", seat: state.activeSeat, cardId }, ctx), committed);
  return syncConstants(noted, ctx);
}
