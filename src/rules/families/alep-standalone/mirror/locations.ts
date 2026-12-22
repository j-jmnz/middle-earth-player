// Rules: alep.the-mirror-of-galadriel-active-location, alep.the-mirror-of-galadriel-retreat (data/rules/entries.json); ledger lines 505045:A:1, 505050:A:1, 505055:A:2, 505061:A:2.
// The verbs the Minas Tirith locations and treacheries of The Mirror of Galadriel need beyond what the families hold: progress on every location in play, an ally attached to Guard Tower out of play, the Threat tokens Walls of Rammas ignores
// and the half of the characters sharing the most common printed Trait that Their Deserters discards.
import type { Instruction } from "../../../../catalog/boundary.ts";
import { currentCause, UNATTRIBUTED } from "../../../core/cause.ts";
import { placeDamage } from "../../../core/damage.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { addModifier } from "../../../core/modified-stat.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { flagged, inPlay, livingSeats, updateCard } from "../../../core/state.ts";
import { cardsUnder, moveCard } from "../../../core/zones.ts";
import { frameScope, refCard, resolveAmount } from "../../../interpret/amounts.ts";
import { placeProgress } from "../../../interpret/effect-verbs.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { lastPicked } from "../../../interpret/player-verbs.ts";
import { characters } from "../../../combat/combat.ts";
import type { Focus } from "../../index.ts";
import { queueFront } from "../../play/refs.ts";
import type { QueueItem } from "../../../windows/frame-types.ts";
import { mirrorActiveOf } from "./active.ts";

type Verb<Name extends Instruction["verb"]> = Extract<Instruction, { verb: Name }>;

/** PlaceProgressOnLocations: `amount` progress on each location in play (every player's active location and every location in the staging area); with a player that has no active location, `stagingExtra` more on each location in the staging area. */
export function placeProgressOnLocations(state: ScenarioState, instruction: Verb<"PlaceProgressOnLocations">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const amount = resolveAmount(state, instruction.amount, frameScope(state, focus.seat, focus.sourceId), ctx);
  const staged = Object.values(state.cards).filter((card) => card.zone === "staging" && printedOf(ctx.cards, card.code).type === "location").map((card) => card.id);
  const active = [state.activeLocation, state.secondActiveLocation].filter((id): id is string => id != null && state.cards[id] != null);
  const lacking = livingSeats(state).some((seat) => mirrorActiveOf(state, seat) == null);
  const extra = lacking ? (instruction.stagingExtra ?? 0) : 0;
  let next = state;
  for (const id of active) if (next.cards[id] && amount > 0) next = placeProgress(next, id, amount, ctx, steps, undefined, false, false);
  for (const id of staged) if (next.cards[id] && amount + extra > 0) next = placeProgress(next, id, amount + extra, ctx, steps, undefined, false, false);
  return next;
}

/** AttachAllyUnder: the last picked ally, from a hand, lies faceup under the source, out of play (505050:A:1); the source gets quest points equal to the ally's Defense while it lies there. */
export function attachAllyUnder(state: ScenarioState, focus: Focus, ctx: ReduceContext): ScenarioState {
  const id = lastPicked(state);
  const card = state.cards[id];
  const host = focus.sourceId && state.cards[focus.sourceId] ? focus.sourceId : null;
  if (!card || !host || card.zone !== "hand") return state;
  const owner = card.owner ?? card.controller ?? focus.seat;
  const held = updateCard(moveCard(state, id, { zone: "under", locationId: host }), id, { face: "up", owner, controller: null });
  const defense = printedOf(ctx.cards, card.code).defense ?? 0;
  return defense > 0 ? addModifier(held, host, host, "questPoints", defense, "whileSourceInPlay") : held;
}

/** DiscardAllyUnder: each card that lies under the source goes to its owner's discard pile (505050:A:1). */
export function discardAllyUnder(state: ScenarioState, focus: Focus): ScenarioState {
  let next = state;
  for (const id of focus.sourceId ? cardsUnder(state, focus.sourceId) : []) {
    const card = next.cards[id];
    const owner = card?.owner ?? card?.controller;
    if (card && owner != null) next = moveCard(next, id, { zone: "discard", seat: owner });
  }
  return next;
}

/** UndoThreatTokens: the Threat tokens a card of this code holds shrink by `amount` (the Forced effect of The Ring Comes to Gondor is ignored for the location, 505045:A:1). */
export function undoThreatTokens(state: ScenarioState, instruction: Verb<"UndoThreatTokens">, focus: Focus, ctx: ReduceContext): ScenarioState {
  const holder = Object.values(state.cards).find((card) => card.code === instruction.code && card.zone !== "setAside" && card.zone !== "removed");
  const amount = resolveAmount(state, instruction.amount, frameScope(state, focus.seat, focus.sourceId), ctx);
  return holder && amount > 0 ? addModifier(state, holder.id, holder.id, "threat", -amount, "whileSourceInPlay") : state;
}

/** DiscardCommonTrait: the acting player chooses the printed Trait most of their characters print (among tied Traits the player chooses, rr.the-word-choose), then discards half (rounded up) of the characters with it: deserters first, the player choosing which (505061:A:2). */
export function discardCommonTrait(state: ScenarioState, instruction: Verb<"DiscardCommonTrait">, focus: Focus, ctx: ReduceContext): ScenarioState {
  const mine = characters(state, focus.seat, ctx.cards).filter((id) => state.cards[id]);
  const withTrait = (trait: string): string[] => mine.filter((id) => printedOf(ctx.cards, state.cards[id]?.code ?? "").traits?.includes(trait));
  if (instruction.trait == null) {
    const count = new Map<string, number>();
    for (const id of mine) for (const trait of printedOf(ctx.cards, state.cards[id]?.code ?? "").traits ?? []) count.set(trait, (count.get(trait) ?? 0) + 1);
    const most = Math.max(0, ...count.values());
    const tied = [...count.entries()].filter(([, number]) => number === most).map(([trait]) => trait);
    if (most === 0) return state;
    if (tied.length === 1) return discardCommonTrait(state, { ...instruction, trait: tied[0] }, focus, ctx);
    const choose: Instruction = { verb: "Choose", who: "actor", options: tied.map((trait) => ({ id: trait, instructions: [{ verb: "DiscardCommonTrait" as const, trait }] })) };
    return queueFront(state, [{ instruction: choose, seat: focus.seat, chosen: null }]);
  }
  // One pick and one discard for each character owed: the first ones among the deserters while any remain, then among the rest.
  const sharing = withTrait(instruction.trait);
  const owed = Math.ceil(sharing.length / 2);
  const deserters = sharing.filter((id) => flagged(state, id, "blanksTraits")).length;
  const items = Array.from({ length: owed }, (_, slot): QueueItem[] => [
    { instruction: { verb: "Pick", pick: { type: "character", control: "you", printedTrait: instruction.trait, ...(slot < deserters ? { deserter: true as const } : {}) } }, seat: focus.seat, chosen: null },
    { instruction: { verb: "Discard", target: { kind: "picked" } }, seat: focus.seat, chosen: null },
  ]).flat();
  return items.length > 0 ? queueFront(state, items) : state;
}

/** MarkSubject: the card the event is about holds the `fellBackUsed` mark until the end of the phase, out of play or not (505054:A:2). */
export function markSubject(state: ScenarioState, focus: Focus): ScenarioState {
  const subject = refCard(state, "subject", frameScope(state, focus.seat, focus.sourceId));
  return subject && focus.sourceId && state.cards[subject] ? addModifier(state, subject, focus.sourceId, "fellBackUsed", 1, "endOfPhase") : state;
}

/** KeepEngagedWith: the last picked enemy lies in the staging area; until the end of the round it cannot be engaged and is considered engaged with the acting player (506073:A:1). */
export function keepEngagedWith(state: ScenarioState, focus: Focus): ScenarioState {
  const id = lastPicked(state);
  const enemy = state.cards[id];
  if (!enemy || enemy.zone !== "staging" || !focus.sourceId) return state;
  return addModifier(addModifier(state, id, focus.sourceId, "cannotBeEngaged", 1, "endOfRound"), id, focus.sourceId, "engagedWithSeat", focus.seat + 1, "endOfRound");
}

/** DamageDeserters: the acting player's characters each take `amount` damage, one at a time; the player then retreats 1 for each deserter character the damage reached (505060:A:2). A deserter whose damage was prevented gives none; one the damage destroyed gives one. */
export function damageDeserters(state: ScenarioState, instruction: Verb<"DamageDeserters">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  let next = state;
  let reached = 0;
  for (const id of characters(state, focus.seat, ctx.cards)) {
    const before = next.cards[id];
    if (!before) continue;
    const deserter = flagged(next, id, "blanksTraits");
    next = placeDamage(next, id, instruction.amount, ctx.cards, steps, "framework", currentCause(steps, UNATTRIBUTED));
    const after = next.cards[id];
    if (deserter && (!after || !inPlay(after.zone) || after.damage > before.damage)) reached += 1;
  }
  return reached > 0 ? queueFront(next, [{ instruction: { verb: "Retreat", amount: reached }, seat: focus.seat, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }]) : next;
}
