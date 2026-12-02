// Rules: rr.engaged, rr.in-play-and-out-of-play, rr.travel, rr.cost, rm.time-x, rr.first-player (data/rules/entries.json); ledger lines 903108:A:2, 903202:A:2 to 903204:A:2, 903205:A:2, 903308:A:2.
// The moves the Ring-maker Nightmare decks add: the topmost enemy of the encounter discard pile put into play engaged, each enemy a discard just made engaged, a Spirit that engages the player who holds its Key or fights its Guardian, and the Travel cost that takes every time counter off the enemies in play.
import type { Instruction } from "../../../catalog/boundary.ts";

import { currentCause, UNATTRIBUTED } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { inPlay, livingSeats } from "../../core/state.ts";
import { hasTrait } from "../../interpret/conditions.ts";
import { dealOneShadow, type ReduceContext } from "../../interpret/interpret.ts";
import { engageEnemy, engageWith } from "../../quest/quest.ts";
import { lastPicked } from "../../interpret/player-verbs.ts";
import { askTarget } from "../../windows/choices.ts";
import { effectData, moveEncounter } from "../encounter/moves.ts";
import { holdsTimeCounter, removeTimeCounterFrom } from "../angmar/time.ts";
import type { Focus } from "../index.ts";
import { keyHeldBy } from "./trial-sweeps.ts";

type Verb<Name extends Instruction["verb"]> = Extract<Instruction, { verb: Name }>;

/** PutTopmostEnemyFromDiscard: the enemy that lies highest in the encounter discard pile enters play engaged with the acting seat (put into play, not revealed), and with `dealShadow` is dealt a shadow card it keeps for its next attack. Nothing happens with no enemy there. */
export function putTopmostEnemyFromDiscard(state: ScenarioState, instruction: Verb<"PutTopmostEnemyFromDiscard">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const id = [...state.encounterDiscard].reverse().find((candidate) => state.cards[candidate] != null && printedOf(ctx.cards, state.cards[candidate]!.code).type === "enemy");
  if (!id) return state;
  const engaged = moveEncounter(state, id, "engaged", focus.seat, ctx, steps);
  return instruction.dealShadow === true ? dealOneShadow(engaged, id, steps, ctx) : engaged;
}

/** EngageEachDiscarded: each enemy among the cards the running effect discarded from the encounter deck (DiscardEncounterTop) that still lies in the discard pile enters play engaged with the acting seat, in the order they were discarded. */
export function engageEachDiscarded(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const found = (effectData(state)?.looked ?? []).filter((id) => state.cards[id]?.zone === "encounterDiscard" && printedOf(ctx.cards, state.cards[id]?.code ?? "").type === "enemy");
  return found.reduce((next, id) => (next.cards[id]?.zone === "encounterDiscard" ? moveEncounter(next, id, "engaged", focus.seat, ctx, steps) : next), state);
}

/**
 * EngageSeatOfKeyOrGuardian: the source Spirit engages a player who controls the Key with the animal's Trait (a hero holds it) or is engaged with the Guardian with that Trait; the first player chooses between two. Nothing happens with none, or when the Spirit is engaged with such a player already.
 */
export function engageSeatOfKeyOrGuardian(state: ScenarioState, instruction: Verb<"EngageSeatOfKeyOrGuardian">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const id = focus.sourceId;
  const spirit = id ? state.cards[id] : undefined;
  if (!id || !spirit || !inPlay(spirit.zone)) return state;
  const holders = new Set<number>();
  for (const card of Object.values(state.cards)) {
    if (hasTrait(state, card.id, instruction.animal, ctx) && hasTrait(state, card.id, "Key", ctx)) {
      const seat = keyHeldBy(state, ctx, card);
      if (seat != null) holders.add(seat);
    }
  }
  for (const seat of livingSeats(state)) {
    if ((state.seats[seat]?.engaged ?? []).some((other) => other !== id && hasTrait(state, other, "Guardian", ctx) && hasTrait(state, other, instruction.animal, ctx))) holders.add(seat);
  }
  const seats = livingSeats(state).filter((seat) => holders.has(seat));
  if (seats.length === 0 || (spirit.zone === "engaged" && spirit.controller != null && seats.includes(spirit.controller))) return state;
  const options = seats.map((seat) => `seat:${seat}`);
  const chosen = focus.chosen && options.includes(focus.chosen) ? focus.chosen : options.length === 1 ? options[0] : undefined;
  if (!chosen) return askTarget(state, { instruction, seat: state.firstPlayer, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, options);
  const seat = Number(chosen.slice("seat:".length));
  return spirit.zone === "engaged" ? engageWith(state, seat, id, steps) : engageEnemy(state, seat, id, steps);
}

/** The enemies in play (staging area or engaged) that hold the Time X keyword and a time counter. */
function enemiesWithTime(state: ScenarioState, ctx: ReduceContext): string[] {
  return Object.values(state.cards).filter((card) => inPlay(card.zone) && printedOf(ctx.cards, card.code).type === "enemy" && holdsTimeCounter(state, card.id, ctx)).map((card) => card.id);
}

/** RemoveAllEnemyTime: every time counter comes off the enemy the last Pick chose, one at a time, so each removal is heard and an enemy whose last counter goes hears it (the heal of Sacred Forest, 903205:A:1); a picked card with no counter changes nothing. */
export function removeAllEnemyTime(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  const id = lastPicked(state);
  let next = state;
  if (state.cards[id] == null || !enemiesWithTime(state, ctx).includes(id)) return state;
  for (let left = state.cards[id]?.resources ?? 0; left > 0; left -= 1) next = removeTimeCounterFrom(next, id, ctx);
  return next;
}

/** Whether the Travel cost RemoveAllEnemyTime cannot be paid: no enemy in play holds a time counter (a cost with no potential to change the game state, rr.cost; the Pick before it finds none then too). */
export function removeAllEnemyTimeUnpayable(state: ScenarioState, instruction: Instruction, ctx: ReduceContext): boolean {
  return instruction.verb === "RemoveAllEnemyTime" && enemiesWithTime(state, ctx).length === 0;
}
