// Rules: rr.resource-match, rr.lasting-effects, rr.encounter-deck, rr.search, hrd.encounter-keyword (data/rules/entries.json); ledger lines 302043:A:3, 302045:A:2, 302051:A:2, 302051:A:3.
//
// The engine of the player cards of Fire on the Eastemnet (docs/brief.md, Fire on the Eastemnet player card readings): a card that needs no resource match for a while, and the top-5 shuffles of
// Guided by Fate. The card and the top 5 cards are shuffled together and put back on top, in the order the game's seed gives (6 cards for a card shuffled in; the Action's own condition is the
// 5 cards that are there to shuffle with). The shuffle itself is in top-shuffle.ts, a leaf that sidequests/encounter.ts reads, so this file may read that one.
import type { Instruction } from "../../../catalog/boundary.ts";
import type { QueueItem, ScenarioState } from "../../core/state.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { lastPicked } from "../../interpret/player-verbs.ts";
import { openBranch } from "../../windows/choices.ts";
import { topFrame } from "../../windows/windows.ts";
import { addDiscount, stackingDiscount } from "../costs/discounts.ts";
import type { Focus } from "../index.ts";
import { hasEncounterKeyword, copiesAside } from "../sidequests/encounter.ts";
import { shufflesIntoTopFor, shuffleIntoTop } from "./top-shuffle.ts";

/** GrantNoResourceMatch: the card picked last, in its controller's hand, needs no resource match until the end of the phase (a stacking discount of 0 that carries the rider, as ReduceNextCost's `noMatch` does). */
export function grantNoResourceMatch(state: ScenarioState, instruction: Extract<Instruction, { verb: "GrantNoResourceMatch" }>, focus: Focus): ScenarioState {
  const id = lastPicked(state);
  const card = state.cards[id];
  if (!card || card.zone !== "hand" || card.controller == null) return state;
  return addDiscount(state, stackingDiscount(card.controller, focus.sourceId, { amount: 0, until: instruction.until, noMatch: true, cardId: id }));
}

/** GrantTraitUntil: the card picked last has the Trait until the end of the phase or round, on that card only (rr.lasting-effects). */
export function grantTraitUntil(state: ScenarioState, instruction: Extract<Instruction, { verb: "GrantTraitUntil" }>, focus: Focus): ScenarioState {
  const id = lastPicked(state);
  if (!state.cards[id]) return state;
  return { ...state, modifiers: [...state.modifiers, { instanceId: id, sourceId: focus.sourceId ?? id, stat: "traitGained", amount: 1, until: instruction.until, trait: instruction.trait }] };
}

/**
 * "Response: When you would shuffle ..." is optional (rr.triggered-ability): a shuffle that names no side (`into`) while the seat controls Guided by Fate asks its controller "top" or "deck", then runs
 * the same verb with the answer. Null when the verb is not that shuffle, no set-aside card of it would be shuffled in, no card says top, or nobody can be asked.
 */
export function askShuffleSide(state: ScenarioState, item: QueueItem, ctx: ReduceContext): ScenarioState | null {
  const instruction = item.instruction;
  if (instruction.verb !== "ShuffleSetAsideIntoEncounterDeck" || instruction.into != null || shufflesIntoTopFor(state, item.seat) === 0) return null;
  if (topFrame(state)?.data?.kind !== "effect" || !hasEncounterKeyword(ctx, instruction.code)) return null;
  if (copiesAside(state, instruction, item.seat).length === 0) return null;
  const choose: Instruction = { verb: "Choose", who: "actor", options: [{ id: "top", instructions: [{ ...instruction, into: "top" }] }, { id: "deck", instructions: [{ ...instruction, into: "deck" }] }] };
  return openBranch(state, { ...item, instruction: choose }, 0, ctx);
}

/** ShuffleDiscardIntoTop: the top card of the encounter discard pile is shuffled into the top `top` cards of the encounter deck. */
export function shuffleDiscardIntoTop(state: ScenarioState, instruction: Extract<Instruction, { verb: "ShuffleDiscardIntoTop" }>): ScenarioState {
  const id = state.encounterDiscard.at(-1);
  if (id == null || !state.cards[id]) return state;
  return shuffleIntoTop(state, id, instruction.top);
}

