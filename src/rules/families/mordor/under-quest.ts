// Rules: rr.setup, rr.reveal, rr.in-play-and-out-of-play, rr.ownership-and-control, rr.the-word-choose (data/rules/entries.json); ledger lines 22149:A:1, 22153:A:2, 22158:A:3, 22159:A:1, 22161:A:2, 22163:B:1 (docs/scenarios/vengeance-of-mordor/the-fortress-of-nurn.md, Readings).
// The cards that lie under the quest deck and the Storm the Castle side quests of The Fortress of Nurn. A card a player puts there lies facedown in the zone `under` of its host, still his (`owner`, `stackedAt` in the order it came, as the cards under a threat dial lie, dial.ts); the Power of Mordor card
// under a side quest lies faceup and is nobody's. The cards under a quest card are out of play (22161:A:1).
import type { Instruction } from "../../../catalog/boundary.ts";

import { currentCause, UNATTRIBUTED } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import { NAMED_PILES, topOf } from "../../core/piles.ts";
import { shuffleIds } from "../../core/seed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { updateCard } from "../../core/state.ts";
import { cardsUnder, moveCard } from "../../core/zones.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { pickedList, seatOf } from "../../interpret/player-verbs.ts";
import { askTarget } from "../../windows/choices.ts";
import { startReveal } from "../../windows/frames.ts";
import { patchTop } from "../../windows/windows.ts";
import { effectData } from "../encounter/moves.ts";
import { lastPickedCard } from "../play/refs.ts";
import { stagedSideQuests } from "../wilderland/night-quest.ts";
import { heldUnder } from "./dial.ts";
import type { Focus } from "../index.ts";

type Verb<Name extends Instruction["verb"]> = Extract<Instruction, { verb: Name }>;

/** The cards under the host that the seat owns, facedown, in the order they were placed. */
function ownUnder(state: ScenarioState, host: string, seat: number): string[] {
  return heldUnder(state, host)
    .filter((id) => state.cards[id]?.owner === seat)
    .sort((left, right) => (state.cards[left]?.stackedAt ?? 0) - (state.cards[right]?.stackedAt ?? 0));
}

/** The card goes facedown under the host, still the seat's, after the cards the host holds. */
function placeUnder(state: ScenarioState, id: string, host: string, seat: number): ScenarioState {
  return updateCard(moveCard(state, id, { zone: "under", locationId: host }), id, { owner: seat, stackedAt: cardsUnder(state, host).length });
}

/** PlacePowerCardUnderSideQuests: the top card of the Power of Mordor deck lies faceup under each encounter side quest of the staging area, in staging order, nobody's and out of play. */
export function placePowerCardUnderSideQuests(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  let next = state;
  for (const quest of stagedSideQuests(state, ctx)) {
    const top = topOf(next, NAMED_PILES.powerOfMordor.deck);
    if (top === undefined) break;
    next = updateCard(moveCard(next, top, { zone: "under", locationId: quest }), top, { face: "up", owner: undefined, stackedAt: undefined });
  }
  return next;
}

/** PlaceDeckCardsUnder: the actor's top `count` cards go facedown under the quest stage card (the quest deck), then under each side quest of the staging area, in staging order; a deck that runs out puts all it had. */
export function placeDeckCardsUnder(state: ScenarioState, instruction: Verb<"PlaceDeckCardsUnder">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const seat = state.seats[focus.seat];
  if (!seat || seat.eliminated) return state;
  const hosts = instruction.underSelf === true ? (focus.sourceId ? [focus.sourceId] : []) : [...(state.questStage ? [state.questStage] : []), ...stagedSideQuests(state, ctx)];
  let next = state;
  for (const host of hosts) {
    const placed = (next.seats[focus.seat]?.deck ?? []).slice(0, instruction.count);
    for (const id of placed) next = placeUnder(next, id, host, focus.seat);
    if (placed.length > 0) steps.push({ kind: "placeUnder", seat: focus.seat, hostId: host, count: placed.length });
  }
  return next;
}

/** PlaceUnderPicked: the card picked before the last one (a card of a hand) goes facedown under the last picked card, still its player's. With either pick empty nothing moves. */
export function placeUnderPicked(state: ScenarioState, steps: EngineStep[]): ScenarioState {
  const cards = pickedList(state).filter((entry) => entry !== "" && seatOf(entry) == null);
  const host = cards[cards.length - 1];
  const id = cards[cards.length - 2];
  const seat = id == null ? -1 : state.seats.findIndex((one) => one.hand.includes(id));
  if (host == null || id == null || seat < 0 || state.cards[host]?.zone === "hand") return state;
  steps.push({ kind: "placeUnder", seat, hostId: host, count: 1 });
  return placeUnder(state, id, host, seat);
}

/** RevealFaceupUnder: each card under the source that no player owns is revealed by the actor as an encounter card that is not from the encounter deck. The frames stack, so the last one started resolves first. */
export function revealFaceupUnder(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const ids = (focus.sourceId ? cardsUnder(state, focus.sourceId) : []).filter((id) => state.cards[id]?.owner == null);
  // The reveal names the effect that asked for it as its cause, not the staging rule a reveal from the deck takes.
  const cause = currentCause(steps, UNATTRIBUTED);
  return [...ids].reverse().reduce((next, id) => {
    const started = startReveal(next, focus.seat, ctx, steps, id);
    const data = started.stack.at(-1)?.data;
    return data?.kind === "reveal" ? patchTop(started, { data: { ...data, cause } }) : started;
  }, state);
}

/** DiscardRandomUnder: the actor discards `count` of his own facedown cards under the source, chosen by the game seed (all of them when fewer). They are the effect's looked cards, replacing those of an earlier player. */
export function discardRandomUnder(state: ScenarioState, instruction: Verb<"DiscardRandomUnder">, focus: Focus, steps: EngineStep[]): ScenarioState {
  const own = focus.sourceId ? ownUnder(state, focus.sourceId, focus.seat) : [];
  const rolled = shuffleIds(own, state.seed, state.seedCursor);
  const taken = rolled.ids.slice(0, instruction.count);
  let next: ScenarioState = { ...state, seedCursor: rolled.cursor };
  for (const id of taken) {
    next = updateCard(moveCard(next, id, { zone: "discard", seat: focus.seat }), id, { face: "up", owner: undefined, stackedAt: undefined });
    steps.push({ kind: "discardedRandom", seat: focus.seat, cardId: id, cause: currentCause(steps, UNATTRIBUTED) });
  }
  const data = effectData(next);
  return data ? patchTop(next, { data: { ...data, looked: taken } }) : next;
}

/** TakeFromUnderPicked: the actor looks at his own facedown cards under the last picked card and adds the one he chooses to his hand (the one he has is taken without asking). */
export function takeFromUnderPicked(state: ScenarioState, instruction: Verb<"TakeFromUnderPicked">, focus: Focus, steps: EngineStep[]): ScenarioState {
  const host = lastPickedCard(state);
  const own = host == null ? [] : ownUnder(state, host, focus.seat);
  if (own.length === 0) return state;
  const chosen = focus.chosen != null && own.includes(focus.chosen) ? focus.chosen : own.length === 1 ? own[0] : undefined;
  if (chosen == null) return effectData(state) ? askTarget(state, { instruction, seat: focus.seat, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, own) : state;
  return updateCard(moveCard(state, chosen, { zone: "hand", seat: focus.seat }), chosen, { face: "up", owner: undefined, stackedAt: undefined });
}
