// Rules: mec109.multiple-staging-areas, rr.first-player, rr.removed-from-game, rr.ownership-and-control (data/rules/entries.json); the stage 3 and 4 cards, the encounter cards and the
// locations of Breaking of the Fellowship (142063 to 142083).
import type { Instruction } from "../../../catalog/boundary.ts";

import type { EngineStep } from "../../core/intents.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { eliminateEmpties } from "../../core/eliminate.ts";
import { frameScope, refCard } from "../../interpret/amounts.ts";
import { lastPicked, seatOf } from "../../interpret/player-verbs.ts";
import { fallenBase, FALLEN_SUFFIX } from "../../core/printed.ts";
import { announceAllyLeft } from "../../core/ally-left.ts";
import type { CardInstance, RingBearerAttachment, ScenarioState } from "../../core/state.ts";
import { livingSeats, updateCard } from "../../core/state.ts";
import { raiseFor } from "../../interpret/verbs.ts";
import { attachTo, LEFT_PLAY, moveCard } from "../../core/zones.ts";
import type { Focus } from "../index.ts";
import { areaOf, headOf, sharing, stageSeat, stagingDest } from "./areas.ts";
import { addTableModifier } from "../encounter/index.ts";
import { gameReads } from "../../core/game-reads.ts";
import { queueEvent } from "../../windows/queue.ts";
import { ringBearerId } from "../burden/deck.ts";

// The verbs src/catalog/families/breaking.ts adds for the stage 3 and 4 cards and the encounter cards. Null when the verb is not one of them.
export function runCards(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState | null {
  switch (instruction.verb) {
    case "RevealIfDiscarded":
      return state;
    case "CancelRevealed":
      return cancelRevealed(state, focus, steps);
    case "RaiseThreatAtStage":
      return raiseAtStage(state, instruction.amount, focus, ctx, steps);
    case "MoveToLeftArea":
      return moveToLeft(state, focus.sourceId, ctx);
    case "MoveToFirstStaging":
      return moveToFirstStaging(state, instruction.target === "picked" ? lastPicked(state) : focus.sourceId, ctx);
    case "MoveToOtherPlayerArea":
      return moveToOtherPlayerArea(state, focus.sourceId, ctx);
    case "FallIntoEvil":
      return fallIntoEvil(state, focus.sourceId, steps);
    case "ReturnFallenHero":
      return returnFallen(state);
    case "RemoveFromGame": {
      const id = instruction.card ? refCard(state, instruction.card, frameScope(state, focus.seat, focus.sourceId)) : instruction.self ? focus.sourceId : lastPicked(state);
      const card = id ? state.cards[id] : undefined;
      if (!id || !card) return state;
      const removed = instruction.card ? removeCard(state, id, steps) : instruction.self ? moveCard(state, id, { zone: "removed" }) : removeFromGame(state, id);
      // An ally in play removed from the game leaves play (Radagast's Request removes the ally that healed Wilyador, 02061:B:2; core/ally-left.ts).
      return removed === state ? removed : announceAllyLeft(removed, card, ctx.cards);
    }
    case "LockFirstPlayer":
      return focus.sourceId ? addTableModifier(state, { stat: "firstPlayerLocked", amount: 1, until: "endOfGame" }, focus) : state;
    case "TakeRingBearer":
      return takeRingBearer(state, focus.seat, ctx, steps);
    default:
      return null;
  }
}

// CancelRevealed (148004:B:1): the reveal frame of the card the event is about is marked canceled and the card, in the staging area, goes to the encounter discard pile: the reveal is over (windows/frames.ts revealStep, a canceled reveal whose card left the staging area pops).
function cancelRevealed(state: ScenarioState, focus: Focus, steps: EngineStep[]): ScenarioState {
  const id = refCard(state, "subject", frameScope(state, focus.seat, focus.sourceId));
  const at = id ? state.stack.findLastIndex((frame) => frame.cardId === id && frame.data.kind === "reveal") : -1;
  const frame = state.stack[at];
  if (!id || frame?.data.kind !== "reveal" || state.cards[id]?.zone !== "staging") return state;
  const discarded = updateCard(moveCard(state, id, { zone: "encounterDiscard" }), id, { face: "up", controller: null });
  // The card that canceled it is named in the step: the table says "Trapped Inside a Barrow: <location> is canceled and discarded".
  steps.push({ kind: "cancel", cardId: id, ...(focus.sourceId ? { by: focus.sourceId } : {}) });
  return { ...discarded, stack: discarded.stack.map((entry, index) => (index === at && entry.data.kind === "reveal" ? { ...entry, data: { ...entry.data, canceled: true } } : entry)) };
}

// "Each player at this stage raises his threat" (142077:A:1): the seat whose staging area holds the source; every living seat with one staging area. A stage as the source (148003:B:2): the players that share its area, none while no player is at it.
function raiseAtStage(state: ScenarioState, amount: number, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const owner = focus.sourceId ? areaOf(state, focus.sourceId) : null;
  const atStage = focus.sourceId && owner == null ? stageSeat(state, focus.sourceId) : null;
  const seats = state.separate ? (owner != null ? [owner] : atStage != null ? sharing(state, atStage) : []) : livingSeats(state);
  let next = state;
  for (const seat of seats) {
    if (state.seats[seat]?.eliminated) continue;
    next = raiseFor(next, { verb: "RaiseThreat", amount, who: "actor" }, { ...focus, seat }, ctx, steps);
  }
  return next;
}

// The staging area to the left is the next living seat's (clockwise, as the first player token passes). A location just explored (in the encounter discard pile) is added to the area to the left of the one it was the active location of (`leftArea`, noted while it holds `remembersArea`);
// with one staging area (stages not separate, or one living seat) there is no area to the left, so it is not able and stays in the encounter discard pile ("add it to the staging area to the left, if able", 906604:A:2).
function moveToLeft(state: ScenarioState, id: string | null, ctx: ReduceContext): ScenarioState {
  const card = id ? state.cards[id] : undefined;
  if (!id || !card) return state;
  if (card.zone === "encounterDiscard") return addExploredToLeft(state, id, ctx);
  const at = areaOf(state, id);
  if (card.zone !== "staging" || at == null) return state;
  for (let step = 1; step < state.seatCount; step += 1) {
    const index = (at + step) % state.seatCount;
    if (!state.seats[index]?.eliminated) return heardArrival(moveCard(state, id, { zone: "staging", area: index }), id, ctx);
  }
  return state;
}

// "After an enemy enters the staging area" hears every arrival, not only a reveal or an add: an enemy moved from one staging area to another or back from an engagement (906602:A:2, mec109.multiple-staging-areas). It is queued as `returnedToStaging`, only in a game whose records name that trigger.
export function heardArrival(state: ScenarioState, id: string, ctx: ReduceContext): ScenarioState {
  if (state.cards[id]?.zone !== "staging" || !gameReads(state, ctx, '"trigger":"returnedToStaging"')) return state;
  return queueEvent(state, { trigger: "returnedToStaging", seat: state.firstPlayer, cardId: id });
}

function addExploredToLeft(state: ScenarioState, id: string, ctx: ReduceContext): ScenarioState {
  if (!state.separate) return state;
  const card = state.cards[id];
  const from = headOf(state, card?.leftArea ?? state.viewSeat ?? state.firstPlayer);
  for (let step = 1; step < state.seatCount; step += 1) {
    const area = (from + step) % state.seatCount;
    if (!state.seats[area]?.eliminated) return heardArrival(updateCard(moveCard(state, id, { zone: "staging", area }), id, { face: "up", controller: area, progress: 0, damage: 0, resources: 0 }), id, ctx);
  }
  return state;
}

// An enemy in a staging area or engaged goes to the first player's staging area; the enemy engaged with the first player or in no area goes to that area too.
function moveToFirstStaging(state: ScenarioState, id: string | null, ctx: ReduceContext): ScenarioState {
  const card = id ? state.cards[id] : undefined;
  if (!id || !card || (card.zone !== "staging" && card.zone !== "engaged")) return state;
  const moved = updateCard(moveCard(state, id, stagingDest(state, state.firstPlayer)), id, { controller: state.separate ? state.firstPlayer : null });
  // An enemy already in that area does not arrive in it.
  return card.zone === "staging" && areaOf(state, id) === areaOf(moved, id) ? moved : heardArrival(moved, id, ctx);
}

// MoveToOtherPlayerArea (901703:A:2): the engaged enemy goes to the staging area of the player the engaged player picked (a player of a different area), as a staging card. With no other area to pick, players who share an area send it to that shared area (not separate, or joined);
// with one player it stays engaged.
function moveToOtherPlayerArea(state: ScenarioState, id: string | null, ctx: ReduceContext): ScenarioState {
  const card = id ? state.cards[id] : undefined;
  if (!id || !card || card.zone !== "engaged" || card.controller == null) return state;
  const own = headOf(state, card.controller);
  const picked = seatOf(lastPicked(state));
  if (picked != null && state.separate && headOf(state, picked) !== own) return heardArrival(updateCard(moveCard(state, id, { zone: "staging", area: headOf(state, picked) }), id, { controller: headOf(state, picked) }), id, ctx);
  if (livingSeats(state).every((seat) => seat === card.controller)) return state;
  return heardArrival(updateCard(moveCard(state, id, stagingDest(state, card.controller)), id, { controller: state.separate ? own : null }), id, ctx);
}

// Fallen Into Evil, attached to a hero: the hero is an enemy in the first player's staging area, its player no longer controlling it.
function fallIntoEvil(state: ScenarioState, sourceId: string | null, steps: EngineStep[]): ScenarioState {
  const source = sourceId ? state.cards[sourceId] : undefined;
  const hero = source?.host ? state.cards[source.host] : undefined;
  if (!source || !hero || hero.zone !== "heroes" || hero.controller == null) return state;
  const seat = hero.controller;
  const slot = Math.max(0, state.seats[seat]?.heroes.indexOf(hero.id) ?? 0);
  let next = moveCard(state, hero.id, stagingDest(state, state.firstPlayer));
  next = updateCard(next, hero.id, { code: hero.code + FALLEN_SUFFIX, owner: seat, controller: state.separate ? state.firstPlayer : null, committed: false, heroSlot: slot });
  // A seat left with no hero is eliminated (rr.player-elimination).
  return eliminateEmpties(next, steps);
}

// Every fallen hero goes back to its owner: one still in play among the owner's heroes, one defeated as an enemy to the owner's discard pile.
function returnFallen(state: ScenarioState): ScenarioState {
  let next = state;
  for (const card of Object.values(state.cards)) {
    if (!card.code.endsWith(FALLEN_SUFFIX)) continue;
    const owner = card.owner ?? 0;
    const restored = { code: fallenBase(card.code), owner: undefined as number | undefined };
    if (card.zone === "staging" || card.zone === "engaged") {
      const back = moveCard(next, card.id, { zone: "heroes", seat: owner });
      next = updateCard(back, card.id, { ...restored, controller: owner });
    } else if (card.zone === "removed" || card.zone === "setAside") {
      next = updateCard(next, card.id, restored);
    } else {
      const back = moveCard(next, card.id, { zone: "discard", seat: owner });
      next = updateCard(back, card.id, { ...restored, controller: owner });
    }
  }
  return next;
}

// The last picked card leaves the game, and the campaign pool (142074:A:2).
// A card leaves the game where it lies (the card an event names, 02061:B:2): a character leaves play and its attachments with it; a seat left with no hero is eliminated.
function removeCard(state: ScenarioState, id: string | null, steps: EngineStep[]): ScenarioState {
  const card = id ? state.cards[id] : undefined;
  if (!id || !card || card.zone === "removed") return state;
  return eliminateEmpties(moveCard(state, id, { zone: "removed" }), steps);
}

function removeFromGame(state: ScenarioState, id: string): ScenarioState {
  const card = state.cards[id];
  if (!card || card.zone === "removed") return state;
  const gone = moveCard(state, id, { zone: "removed" });
  return { ...gone, removedFromPool: [...(gone.removedFromPool ?? []), { code: card.code, seat: null }] };
}

// The Ring-bearer and each card attached to it pass to the actor (142068:A:2). One that stage 2A removed from the game comes back into play under the actor's
// control with the cards that were attached to it: the card names it, as the scenario means (docs/scenarios/fellowship-of-the-ring/breaking-of-the-fellowship.md,
// Breaking of the Fellowship, stage 2B).
function takeRingBearer(state: ScenarioState, seat: number, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  if (state.ringBearerOut) return returnRingBearer(state, state.ringBearerOut, seat);
  const heroId = ringBearerId(state, ctx);
  const hero = heroId ? state.cards[heroId] : undefined;
  if (!heroId || !hero || hero.controller == null || hero.controller === seat || !state.seats[seat]) return state;
  const attachments = hero.attachments.map((id) => ({ id, zone: state.cards[id]?.zone === "play" ? ("play" as const) : ("attached" as const), owner: state.cards[id]?.owner ?? state.cards[id]?.controller ?? null }));
  const moved = updateCard(moveCard(state, heroId, { zone: "heroes", seat }), heroId, { owner: hero.owner ?? hero.controller });
  return eliminateEmpties(carryAttachments(moved, heroId, attachments, seat, {}), steps);
}

// The removed Ring-bearer enters play ready, among the actor's heroes, and its attachments go back on it: the cards left play, so they come back with no tokens
// and not exhausted (rr.ready, rr.in-play-and-out-of-play). Each keeps its owner (rr.ownership-and-control).
function returnRingBearer(state: ScenarioState, out: NonNullable<ScenarioState["ringBearerOut"]>, seat: number): ScenarioState {
  // With no seat to take them, the cards stay out and the record stays for a later reveal.
  if (!state.seats[seat]) return state;
  const { ringBearerOut: _out, ...rest } = state;
  const next: ScenarioState = rest;
  if (next.cards[out.hero]?.zone !== "removed") return next;
  const hero = updateCard(moveCard(next, out.hero, { zone: "heroes", seat }), out.hero, { ...LEFT_PLAY, controller: seat, owner: out.owner ?? seat });
  return carryAttachments(hero, out.hero, out.attachments.filter(({ id }) => next.cards[id]?.zone === "removed"), seat, LEFT_PLAY);
}

// The cards attached to the Ring-bearer go on it under the actor: a player card into the actor's play area, keeping its owner; an encounter card as an attachment
// the actor controls (142068:A:2).
function carryAttachments(state: ScenarioState, heroId: string, attachments: readonly RingBearerAttachment[], seat: number, reset: Partial<CardInstance>): ScenarioState {
  let next = state;
  for (const { id, zone, owner } of attachments) {
    const card = next.cards[id];
    if (!card) continue;
    const moved = zone === "play" ? moveCard(next, id, { zone: "play", seat }) : card.zone === "removed" ? moveCard(next, id, { zone: "attached" }) : next;
    const patch = zone === "play" ? { ...reset, controller: seat, owner: owner ?? seat } : { ...reset, controller: seat };
    next = attachTo(updateCard(moved, id, patch), id, heroId);
  }
  return next;
}
