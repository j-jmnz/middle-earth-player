// Rules: rr.cannot, rr.reveal, rr.drawing-cards (data/rules/entries.json); ledger line 07023:A:1.
// Ill Tidings: a revealed treachery that goes into the first player's hand and cannot leave it. The move is no draw, so no card hears a draw. Four places keep it there: core/zones.ts moveCard refuses a move out of the hand while `heldInHand`; the picks that
// discard from a hand and the random discard leave the card out (families/wilderland/pick.ts barredFromPlayerDiscard asks here); and a Pick that feeds a verb moving the card out of the hand (`leavesHandPicked`, read through families/pelargir/vale/cannot-leave.ts) leaves it out, so an Action with no other target is not offered.
import type { Instruction } from "../../../catalog/boundary.ts";

import { addModifier } from "../../core/modified-stat.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged, heldAmount } from "../../core/state.ts";
import { moveCard } from "../../core/zones.ts";
import type { Focus } from "../index.ts";

/** Whether the card lies in the hand of a living player and holds `cannotLeaveHand`. A seat that is eliminated keeps nothing in its hand (rr.player-elimination). False in every game without the flag. */
export function heldInHand(state: ScenarioState, id: string): boolean {
  if (state.modifiers.length === 0) return false;
  const card = state.cards[id];
  if (!card || card.zone !== "hand" || !flagged(state, id, "cannotLeaveHand")) return false;
  return card.controller == null || !state.seats[card.controller]?.eliminated;
}

/** Whether the table holds `noHandDiscard` (Isen River in the staging area, 902807:A:1): no card is discarded from a hand, by any effect or cost. A played event is no discard. False in every game without the flag. */
export function handDiscardBarred(state: ScenarioState): boolean {
  return state.modifiers.length > 0 && flagged(state, "table", "noHandDiscard");
}

/** Whether the enemy holds `optionalEngageHand` and the seat holds at least that many cards in hand: it cannot optionally engage it (902802:A:1, the `optionalEngage` hook). */
export function optionalEngageHandBarred(state: ScenarioState, enemyId: string, seat: number): boolean {
  if (state.modifiers.length === 0) return false;
  const limit = heldAmount(state, enemyId, "optionalEngageHand");
  return limit > 0 && (state.seats[seat]?.hand ?? []).length >= limit;
}

/** Whether the instruction takes the picked card out of a hand to another place, player or deck (a card that holds `cannotLeaveHand` is no target for it). A conditional instruction is not read. */
export function leavesHandPicked(instruction: Instruction): boolean {
  if ("when" in instruction && instruction.when) return false;
  return instruction.verb === "SwapPicked" || instruction.verb === "GivePicked" || instruction.verb === "MovePicked" || instruction.verb === "ExchangeWithDeckTop";
}

/** DrawSelfIntoHand: the source goes into the hand of the acting seat and holds `cannotLeaveHand` from then on. A source that is no longer in the staging area (canceled and discarded) goes nowhere. */
export function drawSelfIntoHand(state: ScenarioState, _instruction: Extract<Instruction, { verb: "DrawSelfIntoHand" }>, focus: Focus): ScenarioState {
  const id = focus.sourceId;
  const card = id ? state.cards[id] : undefined;
  if (!id || !card || card.zone !== "staging" || state.seats[focus.seat]?.eliminated) return state;
  return addModifier(moveCard(state, id, { zone: "hand", seat: focus.seat }), id, id, "cannotLeaveHand", 1, "endOfGame");
}
