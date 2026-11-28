// Rules: rr.running-out-of-cards, rr.player-elimination, rr.setup, rr.first-player, rr.discard-pile-and-victory-display (data/rules/entries.json); ledger lines 22106:A:1, 22106:B:2, 22107:A:1, 22101:A:2 (docs/scenarios/vengeance-of-mordor/under-the-ash-mountains.md, Readings).
// The deck is the clock of Under the Ash Mountains: the Setup trims each deck to 40 cards, the end of the round discards from it and a player with no card left is eliminated; Hideous Deeps holds cards of the decks under it until it is explored, and an An Evil Place search takes an encounter side quest.
import type { Instruction } from "../../../catalog/boundary.ts";

import { currentCause, UNATTRIBUTED } from "../../core/cause.ts";
import { eliminateSeat } from "../../core/eliminate.ts";
import type { EngineStep } from "../../core/intents.ts";
import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { inPlay, updateCard } from "../../core/state.ts";
import { cardsUnder, moveCard } from "../../core/zones.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { askTarget } from "../../windows/choices.ts";
import { exploredPendingHolds } from "../wizards-quest/khazad.ts";
import { shuffleSeatDeck } from "../deck/moves.ts";
import { markPicked } from "../play/refs.ts";
import type { Focus } from "../index.ts";

const HIDEOUS_DEEPS = "22101";
const DEEPS_FORCED = "22101:forced:1";

type Verb<Name extends Instruction["verb"]> = Extract<Instruction, { verb: Name }>;

/** TrimDeck: the actor discards from the top of his deck until `count` cards are left; a deck of `count` or fewer is left as it is. */
export function trimDeck(state: ScenarioState, instruction: Verb<"TrimDeck">, focus: Focus): ScenarioState {
  const seat = state.seats[focus.seat];
  if (!seat || seat.eliminated || seat.deck.length <= instruction.count) return state;
  return seat.deck.slice(0, seat.deck.length - instruction.count).reduce((next, id) => moveCard(next, id, { zone: "discard", seat: focus.seat }), state);
}

/** EliminateIfDeckEmpty: the actor is eliminated when his own deck holds no card. */
export function eliminateIfDeckEmpty(state: ScenarioState, focus: Focus, steps: EngineStep[]): ScenarioState {
  const seat = state.seats[focus.seat];
  return seat && !seat.eliminated && seat.deck.length === 0 ? eliminateSeat(state, focus.seat, steps) : state;
}

/** PickSideQuestInEncounter: the first player chooses one encounter side quest from the encounter deck and discard pile (one of each code is offered); it becomes the picked card. Nothing is picked when none lies there. */
export function pickSideQuestInEncounter(state: ScenarioState, instruction: Verb<"PickSideQuestInEncounter">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const found = [...state.encounterDeck, ...state.encounterDiscard].filter((id) => state.cards[id] && printedOf(ctx.cards, state.cards[id].code).type === "encounter-side-quest");
  const options = found.filter((id, index) => found.findIndex((other) => state.cards[other]?.code === state.cards[id]?.code) === index);
  if (options.length === 0) return state;
  const chosen = focus.chosen && options.includes(focus.chosen) ? focus.chosen : options.length === 1 ? options[0] : undefined;
  if (!chosen) return askTarget(state, { instruction, seat: state.firstPlayer, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, options);
  return markPicked(state, chosen);
}

/** The cards facedown under the host that a player owns, as the dial holds them (`owner`, `stackedAt`). */
function heldUnder(state: ScenarioState, host: string): string[] {
  return cardsUnder(state, host).filter((id) => state.cards[id]?.owner != null && state.cards[id]?.stackedAt != null);
}

/** Each card under the host goes to its owner's deck (shuffled) or discard pile. */
function releaseUnder(state: ScenarioState, host: string, to: "deck" | "discard"): ScenarioState {
  const held = heldUnder(state, host);
  const moved = held.reduce((next, id) => {
    const seat = next.cards[id]?.owner;
    return seat == null ? next : updateCard(moveCard(next, id, { zone: to, seat }), id, { owner: undefined, stackedAt: undefined });
  }, state);
  if (to === "discard") return moved;
  return [...new Set(held.map((id) => state.cards[id]?.owner))].reduce<ScenarioState>((next, seat) => (seat == null ? next : shuffleSeatDeck(next, seat)), moved);
}

/** ShuffleUnderIntoDecks: each card facedown under the source goes into its owner's deck, and each of those decks is shuffled. The source may lie in the discard pile already (Hideous Deeps explored as the active location). */
export function shuffleUnderIntoDecks(state: ScenarioState, focus: Focus): ScenarioState {
  return focus.sourceId == null ? state : releaseUnder(state, focus.sourceId, "deck");
}

/**
 * The settle sweep: a Hideous Deeps that has left play holding cards (explored in the staging area, discarded by an effect) gives them to their owners' discard piles; they never lie out of the game (docs/scenarios/vengeance-of-mordor/under-the-ash-mountains.md, Readings).
 * It waits while the Deeps' own Forced effect (explored as the active location) is queued or running: that shuffle comes first. One scan of the encounter discard pile guards a game without the card.
 */
export function hideousDeepsSweep(state: ScenarioState): ScenarioState {
  const lost = state.encounterDiscard.filter((id) => state.cards[id]?.code === HIDEOUS_DEEPS && !inPlay(state.cards[id].zone));
  if (lost.length === 0) return state;
  if (exploredPendingHolds(state, { kind: "exploredPending", code: HIDEOUS_DEEPS, effect: DEEPS_FORCED })) return state;
  return lost.reduce((next, id) => (heldUnder(next, id).length > 0 ? releaseUnder(next, id, "discard") : next), state);
}
