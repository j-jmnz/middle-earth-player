// Rules: dcce.encounter-cards, dcce.scalable-upgradable, rr.campaign-setup-checklist, rr.player-deck (data/rules/entries.json); ledger lines 11025:A:1, 11179:A:2, 11181:A:4, 110013:A:2, 110013:B:3,
// 11033:A:2, 11034:A:1. What the scenario's cards do beyond the Uncharted deck: Calphon coming into play, the campaign card's Setup (Spyglass on Calphon, damage traded for threat), a
// resource on the campaign card, and the bottom of a deck (looked at, discarded).
import type { Instruction, InstructionOf } from "../../../catalog/boundary.ts";

import { reshuffleDiscard, resetEncounterDeck } from "../../interpret/verbs.ts";
import { frameScope, resolveAmount } from "../../interpret/amounts.ts";
import { characters } from "../../combat/combat.ts";
import { askTarget } from "../../windows/choices.ts";
import { currentCause, UNATTRIBUTED } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { lastPicked, seatOf } from "../../interpret/player-verbs.ts";
import { hasTrait } from "../../interpret/conditions.ts";
import { modifiedStat, placeDamage } from "../../core/keywords.ts";
import { printedOf } from "../../core/printed.ts";
import { queueEvent } from "../../windows/queue.ts";
import type { ScenarioState } from "../../core/state.ts";
import { inPlay, livingSeats, updateCard } from "../../core/state.ts";
import { patchTop } from "../../windows/windows.ts";
import { attachTo, discardFromHand, moveCard, turnedUp, turnedUpCode } from "../../core/zones.ts";
import { effectData } from "../encounter/moves.ts";
import { askTradeOrKeep } from "../encounter/trade.ts";
import type { Focus } from "../index.ts";
import { queueFront } from "../play/refs.ts";
import { lowerThreatByEffect } from "../quest/threat.ts";
import { forgetCommitted } from "../costs/pay.ts";
import { queueHeard } from "../quest/events.ts";
import { lastPlayer } from "../sea/players.ts";
import { stage } from "./deck.ts";

type Verb<Name extends Instruction["verb"]> = InstructionOf<Name>;

/** PutSetAsideInPlay: the set-aside copy of the card with this name comes into play, ready, under the first player, on the side the campaign deals it. `actor`: under the player who used the effect. `anyPlayer`: the first player chooses which
 * player takes it (a game with one player asks nobody). */
export function putSetAsideInPlay(state: ScenarioState, instruction: Verb<"PutSetAsideInPlay">, focus: Focus, ctx: ReduceContext): ScenarioState {
  const id = state.setAside.find((other) => printedOf(ctx.cards, state.cards[other]?.code ?? "").name === instruction.name);
  if (!id) return state;
  let seat: number | undefined;
  if (instruction.to === "anyPlayer") {
    const seats = livingSeats(state);
    const chosen = focus.chosen?.startsWith("seat:") ? Number(focus.chosen.slice("seat:".length)) : undefined;
    seat = chosen != null && seats.includes(chosen) ? chosen : seats.length === 1 ? seats[0] : undefined;
    if (seat == null) return effectData(state) ? askTarget(state, { instruction, seat: state.firstPlayer, chosen: null }, seats.map((index) => `seat:${index}`)) : state;
  }
  const holder = instruction.withCard ? Object.values(state.cards).find((card) => inPlay(card.zone) && card.controller != null && printedOf(ctx.cards, card.code).name === instruction.withCard) : undefined;
  return updateCard(moveCard(state, id, { zone: "play", seat: seat ?? holder?.controller ?? (instruction.to === "actor" ? focus.seat : instruction.to === "lastPlayer" ? lastPlayer(state) : state.firstPlayer) }), id, { face: turnedUp(state, id) });
}

/** AttachSetAside: the set-aside copy of the card with this code is attached to the card in play with that name. */
export function attachSetAsideTo(state: ScenarioState, instruction: Verb<"AttachSetAsideTo">, ctx: ReduceContext): ScenarioState {
  const id = state.setAside.find((other) => state.cards[other]?.code === instruction.code);
  const host = Object.values(state.cards).find((card) => inPlay(card.zone) && printedOf(ctx.cards, card.code).name === instruction.to);
  if (!id || !host) return state;
  // An objective ally nobody controls yet lies attached to a staged host: the zone is attached, with no seat (50302:A:1).
  if (instruction.uncontrolled) {
    const lying = updateCard(attachTo(moveCard(state, id, { zone: "attached" }), id, host.id), id, { face: "up", exhausted: false, ...(instruction.claimed ? { claimed: true } : {}) });
    return queueEvent(lying, { trigger: "attached", seat: state.firstPlayer, subject: id, other: host.id });
  }
  const seat = host.controller ?? state.firstPlayer;
  const placed = updateCard(moveCard(state, id, { zone: "play", seat }), id, { face: turnedUpCode(state, instruction.code) });
  return queueEvent(attachTo(placed, id, host.id), { trigger: "attached", seat, subject: id, other: host.id });
}

/** The characters in play, each seat's in player order, a seat's in the order `characters` lists them: the order the players decide a trade in. */
function inPlayCharacters(state: ScenarioState, ctx: ReduceContext): string[] {
  return livingSeats(state).flatMap((seat) => characters(state, seat, ctx.cards));
}

/** TradeDamageForThreat: in order, the controller of each character in play chooses to trade or keep; a trade deals `damage` to the character and lowers its controller's threat by
 * `threat`. `character` is the character being decided (absent: the first). */
export function tradeDamageForThreat(state: ScenarioState, instruction: Verb<"TradeDamageForThreat">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const cause = currentCause(steps, UNATTRIBUTED);
  const all = inPlayCharacters(state, ctx);
  const character = instruction.character ?? all[0];
  if (!character || !state.cards[character]) return state;
  const seat = state.cards[character]?.controller ?? focus.seat;
  const next = all[all.indexOf(character) + 1];
  const goOn = (current: ScenarioState): ScenarioState => (next ? queueFront(current, [{ instruction: { ...instruction, character: next }, seat, chosen: null, cause }]) : current);
  const decided = askTradeOrKeep(state, focus, { instruction: { ...instruction, character }, seat, cause }, "Trading damage for threat needs a choice, and no effect is asking", goOn);
  if (decided) return decided;
  const damaged = placeDamage(state, character, instruction.damage, ctx.cards, steps, "framework", cause);
  return goOn(lowerThreatByEffect(damaged, seat, instruction.threat, focus.sourceId, ctx, steps, cause));
}

/** AddCampaignResource: the campaign card in play gains resource tokens. */
export function addCampaignResource(state: ScenarioState, instruction: Verb<"AddCampaignResource">, focus: Focus, ctx: ReduceContext): ScenarioState {
  const card = Object.values(state.cards).find((other) => other.zone === "campaign");
  const amount = resolveAmount(state, instruction.amount, frameScope(state, focus.seat, focus.sourceId), ctx);
  return card && amount > 0 ? updateCard(state, card.id, { resources: card.resources + amount }) : state;
}

// The seat whose deck a verb reads: the actor's, the first player's, the player engaged with the source enemy, or the last picked player's.
function deckSeat(state: ScenarioState, focus: Focus, who: "actor" | "firstPlayer" | "engaged" | "picked" | undefined): number | null {
  if (who === "firstPlayer") return state.firstPlayer;
  if (who === "engaged") return (focus.sourceId ? state.cards[focus.sourceId]?.controller : null) ?? focus.seat;
  if (who === "picked") return seatOf(lastPicked(state));
  return focus.seat;
}

/** LookAtBottom: the bottom `count` cards of a deck are shown to the actor; they are the cards the effect looked at, the bottom card the picked one. */
export function lookAtBottom(state: ScenarioState, instruction: Verb<"LookAtBottom">, focus: Focus, ctx: ReduceContext): ScenarioState {
  const count = instruction.count == null ? 1 : resolveAmount(state, instruction.count, frameScope(state, focus.seat, focus.sourceId), ctx);
  const owner = deckSeat(state, focus, instruction.deck === "picked" ? "picked" : instruction.deck === "firstPlayer" ? "firstPlayer" : "actor");
  const looker = instruction.deck === "firstPlayer" ? state.firstPlayer : focus.seat;
  const ids = instruction.deck === "encounter" ? state.encounterDeck.slice(-count) : owner == null ? [] : (state.seats[owner]?.deck ?? []).slice(-count);
  const data = effectData(state);
  const noted = data ? patchTop(state, { data: { ...data, looked: ids, picked: [...(data.picked ?? []), ...ids.slice(-1)] } }) : state;
  if (ids.length === 0) return noted;
  return { ...noted, window: { kind: "look", seat: looker, cardIds: ids }, activeSeat: looker, passed: [] };
}

/** DiscardBottom: the bottom card of the deck goes to its owner's discard pile; the effect remembers it, for the card's printed cost. */
export function discardBottom(state: ScenarioState, instruction: Verb<"DiscardBottom">, focus: Focus): ScenarioState {
  const seat = deckSeat(state, focus, instruction.who);
  const id = seat == null ? undefined : state.seats[seat]?.deck.at(-1);
  const data = effectData(state);
  if (seat == null || !id || !data) return state;
  const discarded = queueEvent(moveCard(state, id, { zone: "discard", seat }), { trigger: "discardedFromDeck", seat, cardId: id, ...(state.seats[seat]?.deck[0] === id ? {} : { notTop: true as const }) });
  return patchTop(discarded, { data: { ...data, discarded: id } });
}

/** Whether the card DiscardBottom discarded in this effect has a printed cost: its cost, or Infinity for a card with none or when nothing was discarded (the `discardedCost` condition). */
export function discardedCost(state: ScenarioState, ctx: Pick<ReduceContext, "cards">): number {
  const id = effectData(state)?.discarded;
  return (id ? printedOf(ctx.cards, state.cards[id]?.code ?? "").cost : null) ?? Number.POSITIVE_INFINITY;
}

/** DiscardCostlier: from the hand of `who`, each card whose printed cost is higher than that of the card DiscardBottom discarded is discarded. */
export function discardCostlier(state: ScenarioState, instruction: Verb<"DiscardCostlier">, focus: Focus, ctx: ReduceContext): ScenarioState {
  const seat = deckSeat(state, focus, instruction.who);
  const discarded = effectData(state)?.discarded;
  const base = discarded ? printedOf(ctx.cards, state.cards[discarded]?.code ?? "").cost : null;
  if (seat == null || base == null) return state;
  let next = state;
  for (const id of [...(state.seats[seat]?.hand ?? [])]) {
    const cost = printedOf(ctx.cards, state.cards[id]?.code ?? "").cost;
    if (cost != null && cost > base) next = discardFromHand(next, id, state.cards[id]?.owner ?? seat, seat);
  }
  return next;
}

/** How a discard from the top of the encounter deck meets an empty deck: `none` stops, `reset` refills it with the Nightmare reset (10097:A:1), `shuffle` shuffles the discard pile in at once in any phase (rr.running-out-of-cards). */
export type TopRefill = "none" | "reset" | "shuffle";

/** Discards up to `count` cards from the top of the encounter deck, face up, refilling an empty deck as `refill` says; returns the new state and the ids discarded, in order. */
export function discardTopCards(state: ScenarioState, count: number, refill: TopRefill, steps: EngineStep[], ctx: ReduceContext, rule = "rr.running-out-of-cards"): { state: ScenarioState; ids: string[] } {
  let next = state;
  const ids: string[] = [];
  for (let taken = 0; taken < count; taken += 1) {
    if (next.encounterDeck.length === 0) {
      if (refill === "reset") next = resetEncounterDeck(next, steps, ctx);
      else if (refill === "shuffle") next = reshuffleDiscard(next, steps, rule);
    }
    const id = next.encounterDeck[0];
    if (id === undefined) break;
    ids.push(id);
    next = updateCard(moveCard(next, id, { zone: "encounterDiscard" }), id, { face: "up", controller: null });
  }
  return { state: next, ids };
}

/**
 * DiscardEncounterTop: the top cards of the encounter deck go to its discard pile, face up; they are the cards the effect looked at. A deck that ran out during the effect is reset before the next card is discarded (10097:A:1).
 * DiscardEncounterTopMore is the same discard, and the cards join the ones the effect discarded before, so the amount `discardedMatching` and StageDiscarded read them all (05024:A:1).
 */
export function discardEncounterTop(state: ScenarioState, instruction: Verb<"DiscardEncounterTop"> | Verb<"DiscardEncounterTopMore">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const count = resolveAmount(state, instruction.count, frameScope(state, focus.seat, focus.sourceId), ctx);
  const before = instruction.verb === "DiscardEncounterTopMore" ? (effectData(state)?.looked ?? []) : [];
  const { state: next, ids } = discardTopCards(state, count, instruction.reset ? "reset" : "none", steps, ctx);
  const data = effectData(next);
  return data ? patchTop(next, { data: { ...data, looked: [...before, ...ids] } }) : next;
}

/**
 * "Discard the top X cards of the encounter deck to travel here" (Orc Cave, 07028:A:2): a Travel line is a cost and a partial discard is not a payment (rr.travel, rr.cost), so
 * with fewer than X cards in the deck the players cannot travel; with a player who has no ready character, "each player exhausts one" cannot be paid either. The deck is not refilled outside the quest phase (rr.running-out-of-cards); a line with `reset` refills it as it discards.
 */
export function travelUnpayable(state: ScenarioState, instruction: Instruction, ctx: ReduceContext, locationId: string): boolean {
  // "Each player exhausts 1 character he controls to travel here" (Guard Tower, 22154:A:2): every player pays, so a player with no ready character leaves the cost unpaid.
  if (instruction.verb === "EachExhaustsOne") return livingSeats(state).some((seat) => !characters(state, seat, ctx.cards).some((id) => state.cards[id] && !state.cards[id]?.exhausted));
  if (instruction.verb !== "DiscardEncounterTop" || instruction.reset) return false;
  return state.encounterDeck.length < resolveAmount(state, instruction.count, frameScope(state, state.firstPlayer, locationId), ctx);
}

/** StageLooked: each player in turn adds one card of the trait and type, among those the effect discarded, to the staging area. */
export function stageLooked(state: ScenarioState, instruction: Verb<"StageLooked">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const order = livingSeats(state);
  const seat = instruction.seat ?? (instruction.own ? focus.seat : order[0]);
  if (seat == null || !order.includes(seat)) return state;
  const cause = currentCause(steps, UNATTRIBUTED);
  const options = (effectData(state)?.looked ?? []).filter((id) => state.cards[id]?.zone === "encounterDiscard" && printedOf(ctx.cards, state.cards[id]?.code ?? "").type === instruction.type && hasTrait(state, id, instruction.trait, ctx));
  const nextSeat = instruction.own ? undefined : order[order.indexOf(seat) + 1];
  const goOn = (current: ScenarioState): ScenarioState => (nextSeat == null ? current : queueFront(current, [{ instruction: { ...instruction, seat: nextSeat }, seat: nextSeat, chosen: null, cause }]));
  if (options.length === 0) return state;
  const chosen = focus.chosen && options.includes(focus.chosen) ? focus.chosen : options.length === 1 ? options[0] : undefined;
  if (!chosen) return askTarget(state, { instruction: { ...instruction, seat }, seat, chosen: null, cause }, options);
  return goOn(stage(updateCard(state, chosen, { face: "up" }), chosen, seat, ctx));
}

/** RemoveWillpowerFromQuest: the first player removes committed characters one at a time until their Willpower adds up to the amount, or none is left to remove. */
export function removeWillpowerFromQuest(state: ScenarioState, instruction: Verb<"RemoveWillpowerFromQuest">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const left = instruction.left ?? resolveAmount(state, instruction.amount, frameScope(state, focus.seat, focus.sourceId), ctx);
  const options = livingSeats(state).flatMap((seat) => characters(state, seat, ctx.cards).filter((id) => state.cards[id]?.committed));
  if (left <= 0 || options.length === 0) return state;
  const cause = currentCause(steps, UNATTRIBUTED);
  const chosen = focus.chosen && options.includes(focus.chosen) ? focus.chosen : options.length === 1 ? options[0] : undefined;
  if (!chosen) return effectData(state) ? askTarget(state, { instruction: { ...instruction, left }, seat: state.firstPlayer, chosen: null, cause }, options) : state;
  const card = state.cards[chosen];
  if (!card) return state;
  const removed = queueHeard(forgetCommitted(updateCard(state, chosen, { committed: false }), chosen), ctx, { trigger: "removedFromQuest", seat: card.controller, subject: chosen });
  const rest = left - modifiedStat(state, card, "willpower", ctx.cards);
  return rest > 0 ? queueFront(removed, [{ instruction: { ...instruction, left: rest }, seat: focus.seat, chosen: null, cause }]) : removed;
}

/** EachExhaustsOne: each player in turn exhausts one ready character they control, choosing among them. */
export function eachExhaustsOne(state: ScenarioState, instruction: Verb<"EachExhaustsOne">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const order = livingSeats(state);
  const seat = instruction.seat ?? order[0];
  if (seat == null || !order.includes(seat)) return state;
  const cause = currentCause(steps, UNATTRIBUTED);
  const options = characters(state, seat, ctx.cards).filter((id) => state.cards[id] && !state.cards[id]?.exhausted);
  const nextSeat = order[order.indexOf(seat) + 1];
  const goOn = (current: ScenarioState): ScenarioState => (nextSeat == null ? current : queueFront(current, [{ instruction: { ...instruction, seat: nextSeat }, seat: nextSeat, chosen: null, cause }]));
  if (options.length === 0) return goOn(state);
  const chosen = focus.chosen && options.includes(focus.chosen) ? focus.chosen : options.length === 1 ? options[0] : undefined;
  if (!chosen) return effectData(state) ? askTarget(state, { instruction: { ...instruction, seat }, seat, chosen: null, cause }, options) : state;
  return goOn(updateCard(state, chosen, { exhausted: true }));
}

/** MayDiscardShadow: the actor chooses to discard the shadow card dealt to the last picked enemy or to keep it. */
export function mayDiscardShadow(state: ScenarioState, instruction: Verb<"MayDiscardShadow">, focus: Focus): ScenarioState {
  const enemy = state.cards[lastPicked(state)];
  if (!enemy?.shadowId) return state;
  if (focus.chosen == null) {
    return effectData(state) ? askTarget(state, { instruction, seat: focus.seat, chosen: null, cause: currentCause([], UNATTRIBUTED) }, ["discard", "keep"]) : state;
  }
  return focus.chosen === "discard" ? moveCard(state, enemy.shadowId, { zone: "encounterDiscard" }) : state;
}
