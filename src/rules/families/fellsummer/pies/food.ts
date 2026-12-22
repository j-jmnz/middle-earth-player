// Rules: rr.player-elimination, rr.replacement-effects (data/rules/entries.json); ledger lines 307097:A:1, 307098:A:1, 307060:A:2, 307061:A:1, 307056:A:1.
// The Food objectives of Pies for the Party: each player controls one and its resource tokens are the Food (docs/scenarios/fell-summer/pies-for-the-party.md, Food tokens). Every token a player discards goes through `loseFood`.
import type { InstructionOf } from "../../../../catalog/boundary.ts";

import { currentCause, ruleCause, UNATTRIBUTED } from "../../../core/cause.ts";
import { markLoss } from "../../../core/eliminate.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { placeDamage } from "../../../core/keywords.ts";
import { printedOf } from "../../../core/printed.ts";
import { drawRandomSetAside } from "../../../core/set-aside-draw.ts";
import { flagged, livingSeats, updateCard, type ScenarioState } from "../../../core/state.ts";
import { moveCard } from "../../../core/zones.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { askTarget } from "../../../windows/choices.ts";
import { queueEvent } from "../../../windows/queue.ts";
import type { Focus } from "../../index.ts";
import { queueFront } from "../../play/refs.ts";

const PROTECTOR = "307061";

const isFood = (state: ScenarioState, ctx: ReduceContext, id: string): boolean => {
  const card = state.cards[id];
  if (!card) return false;
  const printed = printedOf(ctx.cards, card.code);
  return printed.type === "objective" && printed.traits.includes("Food");
};

/** The Food objective the seat controls, or undefined. */
export function foodOf(state: ScenarioState, seat: number, ctx: ReduceContext): string | undefined {
  return state.seats[seat]?.play.find((id) => isFood(state, ctx, id));
}

const tokens = (state: ScenarioState, id: string): number => state.cards[id]?.resources ?? 0;

/** The resource tokens on the seat's Food objective, 0 with none. */
export function foodTokens(state: ScenarioState, seat: number, ctx: ReduceContext): number {
  const food = foodOf(state, seat, ctx);
  return food ? tokens(state, food) : 0;
}

/** 1 resource token is discarded from the seat's Food objective, unless a card takes it instead. Nothing for a seat with no Food or an empty one. */
export function loseFood(state: ScenarioState, seat: number, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  if (state.lost || state.seats[seat]?.eliminated) return state;
  const food = foodOf(state, seat, ctx);
  if (!food || tokens(state, food) <= 0) return state;
  // Protector of the Pies (307061:A:1): the hero takes 1 damage instead and the card is discarded.
  const hero = state.seats[seat]?.heroes.find((id) => flagged(state, id, "piesFoodShield"));
  if (hero) {
    const protector = state.cards[hero]?.attachments.find((id) => state.cards[id]?.code === PROTECTOR);
    const hurt = placeDamage(state, hero, 1, ctx.cards, steps, "framework", currentCause(steps, ruleCause("rr.replacement-effects")));
    return protector && hurt.cards[protector]?.zone !== "encounterDiscard" ? moveCard(hurt, protector, { zone: "encounterDiscard" }) : hurt;
  }
  const taken = updateCard(state, food, { resources: tokens(state, food) - 1 });
  const heard = queueEvent(taken, { trigger: "piesFoodTaken", seat, subject: food });
  return flagged(heard, "table", "piesFoodLossLoses") ? markLoss(heard, "A token was discarded from a Food objective") : heard;
}

export function loseFoodVerb(state: ScenarioState, instruction: InstructionOf<"PiesLoseFood">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const source = focus.sourceId ? state.cards[focus.sourceId] : undefined;
  const seats =
    instruction.who === "actor" ? [focus.seat] :
    instruction.who === "firstPlayer" ? [state.firstPlayer] :
    instruction.who === "engaged" ? (source?.zone === "engaged" && source.controller != null ? [source.controller] : []) :
    // Every player, the first player first (rr.first-player).
    [...livingSeats(state).filter((seat) => seat >= state.firstPlayer), ...livingSeats(state).filter((seat) => seat < state.firstPlayer)];
  return seats.reduce((current, seat) => loseFood(current, seat, ctx, steps), state);
}

export function takeFood(state: ScenarioState, seat: number, count: number, ctx: ReduceContext): ScenarioState {
  const drawn = drawRandomSetAside(state, (id) => isFood(state, ctx, id));
  if (!drawn) return state;
  return updateCard(moveCard({ ...state, seedCursor: state.seedCursor + 1 }, drawn, { zone: "play", seat }), drawn, { resources: count, face: "up" });
}

export function refillFood(state: ScenarioState, instruction: InstructionOf<"PiesRefillFood">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  if (state.lost) return state;
  const short = livingSeats(state).flatMap((seat) => {
    const food = foodOf(state, seat, ctx);
    return food && tokens(state, food) < instruction.to ? [{ seat, food, count: tokens(state, food) }] : [];
  });
  if (short.length === 0) return state;
  const fewest = Math.min(...short.map((entry) => entry.count));
  const tied = short.filter((entry) => entry.count === fewest);
  const cause = currentCause(steps, UNATTRIBUTED);
  let chosen: (typeof tied)[number] | undefined = tied[0];
  if (tied.length > 1) {
    if (focus.chosen == null) return askTarget(state, { instruction, seat: state.firstPlayer, chosen: null, cause }, tied.map((entry) => `seat:${entry.seat}`));
    chosen = tied.find((entry) => `seat:${entry.seat}` === focus.chosen);
  }
  if (!chosen) return state;
  // The reveal is resolved in full before the players are counted again (307098:A:1).
  return queueFront(updateCard(state, chosen.food, { resources: chosen.count + 1 }), [
    { instruction: { verb: "RevealEncounter" }, seat: chosen.seat, chosen: null, cause },
    { instruction, seat: focus.seat, chosen: null, cause },
  ]);
}

export function exchangeFood(state: ScenarioState, instruction: InstructionOf<"PiesExchangeFood">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const held = livingSeats(state).flatMap((seat) => {
    const food = foodOf(state, seat, ctx);
    return food ? [{ seat, food }] : [];
  });
  const solo = livingSeats(state).length === 1;
  const swappable = solo && state.setAside.some((id) => isFood(state, ctx, id));
  const pairs = held.flatMap((one, at) => held.slice(at + 1).map((other) => `pair:${one.seat}:${other.seat}`));
  const options = solo ? (swappable && held.length === 1 ? ["swap"] : []) : pairs;
  if (options.length === 0) return state;
  if (focus.chosen == null) return askTarget(state, { instruction, seat: state.firstPlayer, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, ["none", ...options]);
  if (focus.chosen === "swap" && held[0]) {
    const old = held[0];
    const drawn = drawRandomSetAside(state, (id) => isFood(state, ctx, id));
    if (!drawn) return state;
    const count = tokens(state, old.food);
    const entered = updateCard(moveCard({ ...state, seedCursor: state.seedCursor + 1 }, drawn, { zone: "play", seat: old.seat }), drawn, { resources: count, face: "up" });
    return updateCard(moveCard(entered, old.food, { zone: "setAside" }), old.food, { resources: 0 });
  }
  const [, first, second] = focus.chosen.split(":").map(Number);
  const one = held.find((entry) => entry.seat === first);
  const other = held.find((entry) => entry.seat === second);
  if (!one || !other) return state;
  const moved = moveCard(moveCard(state, one.food, { zone: "play", seat: other.seat }), other.food, { zone: "play", seat: one.seat });
  return updateCard(updateCard(moved, one.food, { resources: tokens(state, one.food) }), other.food, { resources: tokens(state, other.food) });
}

export function removeDeckTop(state: ScenarioState, seat: number, amount: number): ScenarioState {
  const top = state.seats[seat]?.deck.slice(0, amount) ?? [];
  return top.reduce((current, id) => moveCard(current, id, { zone: "removed" }), state);
}
