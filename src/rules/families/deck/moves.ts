// Rules: rr.in-play-and-out-of-play, rr.ownership-and-control, rr.discard-pile-and-victory-display, rr.attachment-cards,
// rr.removed-from-game, rr.play-and-put-into-play, rr.search (data/rules/entries.json).
//
// The deck family's verbs that move player cards between a deck, a hand, a discard pile and play: MoveCard, PutIntoPlay,
// GivePicked, SwapPicked, ShuffleDiscardIntoDeck, ShuffleHandIntoDeck, DiscardFromDeck, AddToX and ActAs.
import type { Instruction, InstructionOf } from "../../../catalog/boundary.ts";

import { frameScope, refCard, resolveAmount } from "../../interpret/amounts.ts";
import { currentCause, UNATTRIBUTED } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { releaseAttachments } from "../../core/keywords.ts";
import { matchesPick } from "../../interpret/pick.ts";
import { lastPicked, pickedList, putOnDeck, seatOf } from "../../interpret/player-verbs.ts";
import { isPlayerType, printedOf } from "../../core/printed.ts";
import { announceAllyLeft } from "../../core/ally-left.ts";
import { discardLockedFor } from "../angmar/lock.ts";
import { heroLockedInDiscard } from "../nightmare/pick.ts";
import { eventShuffleBarred } from "../mordor/event-shuffle.ts";
import { announceTopDiscard } from "./pressure.ts";
import { beginDeckDiscard, discardTopCard, discardsOneAtATime } from "./one-at-a-time.ts";
import { markShort } from "../../interpret/effect-verbs.ts";
import { shuffleIds } from "../../core/seed.ts";
import type { CardInstance, DeckDiscard, EffectData, ScenarioState } from "../../core/state.ts";
import { inPlay, updateCard, withSeat } from "../../core/state.ts";
import { patchTop, topFrame } from "../../windows/windows.ts";
import { moveCard } from "../../core/zones.ts";
import type { Focus } from "../index.ts";

type Verb<Name extends Instruction["verb"]> = InstructionOf<Name>;

export function effectData(state: ScenarioState): EffectData | null {
  const data = topFrame(state)?.data;
  return data?.kind === "effect" ? data : null;
}

function patchData(state: ScenarioState, patch: Partial<EffectData>): ScenarioState {
  const data = effectData(state);
  return data ? patchTop(state, { data: { ...data, ...patch } }) : state;
}

// The player a card belongs to: the one whose deck it came from.
function ownerOf(card: CardInstance): number | null {
  return card.owner ?? card.controller;
}

// The zone group MoveCard's `from` names.
export function zoneGroup(card: CardInstance): "hand" | "play" | "discard" | "deck" | null {
  if (inPlay(card.zone)) return "play";
  return card.zone === "hand" || card.zone === "discard" || card.zone === "deck" ? card.zone : null;
}

export function shuffleSeatDeck(state: ScenarioState, seat: number): ScenarioState {
  const pile = state.seats[seat];
  if (!pile) return state;
  const shuffled = shuffleIds(pile.deck, state.seed, state.seedCursor);
  return { ...withSeat(state, seat, { ...pile, deck: shuffled.ids }), seedCursor: shuffled.cursor };
}

// A player card leaving play: its attachments are discarded (rr.attachment-cards), it loses its tokens and state, and an ally
// is announced as having left play.
function leavePlay(state: ScenarioState, id: string, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const card = state.cards[id];
  if (!card || !inPlay(card.zone)) return state;
  const released = updateCard(releaseAttachments(state, id, ctx.cards, steps), id, { damage: 0, progress: 0, resources: 0, exhausted: false, committed: false });
  return announceAllyLeft(released, card, ctx.cards);
}

// MoveCard: a player card goes to its owner's hand, deck or discard pile. Any card can be removed from the game, an encounter card too (a Chicken objective, 307101:B:2).
export function moveCardVerb(state: ScenarioState, instruction: Verb<"MoveCard">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const id = refCard(state, instruction.card ?? "picked", frameScope(state, focus.seat, focus.sourceId)) ?? "";
  const card = state.cards[id];
  if (!card || (instruction.to !== "removed" && !isPlayerType(printedOf(ctx.cards, card.code)))) return state;
  const group = zoneGroup(card);
  if (instruction.from && (group == null || !instruction.from.includes(group))) return state;
  const owner = ownerOf(card);
  if (owner == null && instruction.to !== "removed") return state;
  const left = leavePlay(state, id, ctx, steps);
  switch (instruction.to) {
    case "hand":
      return moveCard(left, id, { zone: "hand", seat: owner ?? focus.seat });
    case "deckTop":
      return putOnDeck(left, id, "top");
    case "deckBottom":
      return putOnDeck(left, id, "bottom");
    case "deckShuffle":
      return putOnDeck(left, id, "shuffle");
    case "discard":
      return moveCard(left, id, { zone: "discard", seat: owner ?? focus.seat });
    case "removed":
      return moveCard(left, id, { zone: "removed" });
  }
}

// GivePicked: the card picked before the last leaves its player's hand for the hand of the player picked last, and is picked
// again for what follows.
export function givePicked(state: ScenarioState): ScenarioState {
  const list = pickedList(state);
  const id = list.at(-2) ?? "";
  const seat = seatOf(list.at(-1) ?? "");
  const card = state.cards[id];
  if (!card || card.zone !== "hand" || seat == null || card.controller === seat || state.seats[seat]?.eliminated) return state;
  const owner = ownerOf(card);
  const moved = moveCard(state, id, { zone: "hand", seat });
  const owned = owner != null && owner !== seat ? updateCard(moved, id, { owner }) : updateCard(moved, id, { owner: undefined });
  const data = effectData(owned);
  return data ? patchTop(owned, { data: { ...data, picked: [...(data.picked ?? []), id] } }) : owned;
}

// SwapPicked: the deck card picked before the last and the hand card picked last change places.
export function swapPicked(state: ScenarioState): ScenarioState {
  const list = pickedList(state);
  const deckId = list.at(-2) ?? "";
  const handId = list.at(-1) ?? "";
  const deckCard = state.cards[deckId];
  const handCard = state.cards[handId];
  if (deckCard?.zone !== "deck" || handCard?.zone !== "hand" || deckCard.controller == null || handCard.controller == null) return state;
  const deckSeat = deckCard.controller;
  const handSeat = handCard.controller;
  const at = state.seats[deckSeat]?.deck.indexOf(deckId) ?? -1;
  let next = moveCard(state, deckId, { zone: "hand", seat: handSeat });
  next = moveCard(next, handId, { zone: "deck", seat: deckSeat });
  const pile = next.seats[deckSeat];
  if (!pile || at < 0) return next;
  const rest = pile.deck.filter((entry) => entry !== handId);
  next = withSeat(next, deckSeat, { ...pile, deck: [...rest.slice(0, at), handId, ...rest.slice(at)] });
  // The card from the hand is one of the cards the effect looked at now ("return the 3 cards to the top of your deck").
  const looked = effectData(next)?.looked;
  return looked ? patchData(next, { looked: looked.map((entry) => (entry === deckId ? handId : entry)) }) : next;
}

// ShuffleDiscardIntoDeck: the player's discard pile goes into their deck, which is shuffled.
export function shuffleDiscardIn(state: ScenarioState, instruction: Verb<"ShuffleDiscardIntoDeck">, focus: Focus, ctx: ReduceContext): ScenarioState {
  if (discardLockedFor(state, focus.sourceId, ctx) || eventShuffleBarred(state, focus.sourceId, ctx)) return state;
  const seat = instruction.who === "picked" ? seatOf(lastPicked(state)) : focus.seat;
  if (seat == null || !state.seats[seat]) return state;
  let next = state;
  for (const id of [...(state.seats[seat]?.discard ?? [])]) if (!heroLockedInDiscard(state, id, ctx)) next = moveCard(next, id, { zone: "deck", seat });
  return shuffleSeatDeck(next, seat);
}

// ShuffleSetAsideIntoDeck: a set-aside card with the printed code goes into the acting player's deck, shuffled in. Nothing happens when none is set aside.
export function shuffleSetAsideIn(state: ScenarioState, code: string, seat: number): ScenarioState {
  const id = state.setAside.find((other) => state.cards[other]?.code === code);
  return id && state.seats[seat] ? shuffleSeatDeck(moveCard(state, id, { zone: "deck", seat }), seat) : state;
}

// RemoveDiscardFromGame: every card in the actor's discard pile is removed from the game (900908:A:1), in discard order.
export function removeDiscardFromGame(state: ScenarioState, focus: Focus): ScenarioState {
  let next = state;
  for (const id of [...(state.seats[focus.seat]?.discard ?? [])]) next = moveCard(next, id, { zone: "removed" });
  return next;
}

// ShuffleHandIntoDeck: the actor's hand (but the card resolving, and with `keepPicked` the picked card) goes into their deck, which is shuffled; X is how many.
export function shuffleHandIn(state: ScenarioState, focus: Focus, keepPicked = false): ScenarioState {
  const kept = keepPicked ? lastPicked(state) : "";
  const hand = (state.seats[focus.seat]?.hand ?? []).filter((id) => id !== focus.sourceId && id !== kept);
  let next = state;
  for (const id of hand) next = moveCard(next, id, { zone: "deck", seat: focus.seat });
  return patchData(shuffleSeatDeck(next, focus.seat), { x: hand.length });
}

// DiscardFromDeck: the top cards of the actor's deck go to the discard pile, announced; they are the cards the effect looked
// at, and `count` sets X to how many of them match and picks the first one that does. While a card in the game hears a card
// discarded from a deck, they go one card at a time and the count waits for the last (one-at-a-time.ts).
export function discardFromDeck(state: ScenarioState, instruction: Verb<"DiscardFromDeck">, focus: Focus, ctx: ReduceContext, steps?: EngineStep[]): ScenarioState {
  const scope = frameScope(state, focus.seat, focus.sourceId);
  const amount = resolveAmount(state, instruction.amount, scope, ctx);
  let next = instruction.shuffle ? shuffleSeatDeck(state, focus.seat) : state;
  const top = (next.seats[focus.seat]?.deck ?? []).slice(0, Math.max(0, amount));
  if (instruction.announce === true && steps && top.length > 0) steps.push({ kind: "deckDiscard", seat: focus.seat, count: top.length, cause: currentCause(steps, UNATTRIBUTED) });
  if (discardsOneAtATime(next, focus.seat, amount, focus.sourceId, ctx)) return beginDeckDiscard(next, focus.seat, amount, { under: next.stack.at(-1)?.id ?? null, finish: { instruction, sourceId: focus.sourceId, amount } });
  for (let at = 0; at < top.length; at += 1) next = discardTopCard(next, focus.seat).state;
  return finishDeckDiscard(next, { seat: focus.seat, left: 0, ids: top, finish: { instruction, sourceId: focus.sourceId, amount } }, ctx);
}

// The end of a DiscardFromDeck, with every card discarded: the cards are the ones the effect looked at, and the count is read.
export function finishDeckDiscard(state: ScenarioState, pending: DeckDiscard, ctx: ReduceContext): ScenarioState {
  const finish = pending.finish;
  if (!finish) return state;
  const { instruction, sourceId, amount } = finish;
  // A card discarded twice (put back on the bottom of a deck the same discard then emptied) is one of "those cards" once.
  const [seat, top] = [pending.seat, [...new Set(pending.ids)]];
  const scope = frameScope(state, seat, sourceId);
  const floor = instruction.costAtLeast == null ? null : resolveAmount(state, instruction.costAtLeast, scope, ctx);
  let next = announceTopDiscard(patchData(state, { looked: top, discardedFromDecks: [...(effectData(state)?.discardedFromDecks ?? []), ...top] }), seat, top.length, ctx);
  // A deck of fewer cards than the discard names stops it short, so the text after "then" is not attempted (the `thenResolves` condition, rr.then).
  if (top.length < amount) next = markShort(next, ctx);
  const count = instruction.count;
  if (!count) return next;
  const at = { seat, sourceId, counting: true, ...(scope.x != null ? { x: scope.x } : {}) };
  const matching = top.filter((id) => {
    const card = next.cards[id];
    if (!card || !matchesPick(next, id, count, at, ctx)) return false;
    const cost = printedOf(ctx.cards, card.code).cost;
    return floor == null || (cost != null && cost >= floor);
  });
  const data = effectData(next);
  return data ? patchTop(next, { data: { ...data, x: matching.length, picked: [...(data.picked ?? []), matching[0] ?? ""] } }) : next;
}

// AddToX: the effect's X grows by the amount.
export function addToX(state: ScenarioState, instruction: Verb<"AddToX">, focus: Focus, ctx: ReduceContext): ScenarioState {
  const scope = frameScope(state, focus.seat, focus.sourceId);
  return patchData(state, { x: (scope.x ?? 0) + resolveAmount(state, instruction.amount, scope, ctx) });
}

function actingSeat(state: ScenarioState, actor: number, who: Verb<"ActAs">["who"], player: string | undefined, sourceId: string | null, subject: string | undefined): number | null {
  switch (who) {
    // "that ally's owner" (300003:A:1): the seat whose deck the event's card came from.
    case "subjectOwner": {
      const card = subject ? state.cards[subject] : undefined;
      return card ? ownerOf(card) : null;
    }
    // "your hand" on an enemy: the player the enemy is engaged with, whoever the event happened to (903102:A:1).
    case "sourceEngaged": {
      const source = sourceId ? state.cards[sourceId] : undefined;
      return source?.zone === "engaged" ? (source.controller ?? actor) : actor;
    }
    case "actor":
      return actor;
    case "firstPlayer":
      return state.firstPlayer;
    default:
      return seatOf(player ?? "");
  }
}

/** The instructions still queued in the running effect resolve for `seat` from now on (the effect's other data stays). Nothing changes outside an effect frame. */
export function reseatQueue(state: ScenarioState, seat: number): ScenarioState {
  const data = effectData(state);
  return data ? patchTop(state, { data: { ...data, queue: data.queue.map((item) => ({ ...item, seat })) } }) : state;
}

// ActAs: the rest of the effect resolves for the last picked player, the first player (rr.first-player), the effect's actor again, or the owner of the event's card.
export function actAs(state: ScenarioState, instruction: Verb<"ActAs">, focus: Focus): ScenarioState {
  const data = effectData(state);
  if (!data) return state;
  const player = [...(data.picked ?? [])].reverse().find((entry) => seatOf(entry) != null);
  const seat = actingSeat(state, data.actor, instruction.who, player, focus.sourceId, data.subject);
  if (seat == null || !state.seats[seat] || state.seats[seat]?.eliminated) return state;
  return reseatQueue(state, seat);
}
