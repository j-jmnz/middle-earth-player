// Rules: rr.objective-cards, rr.ownership-and-control, rr.restricted, rr.in-play-and-out-of-play (data/rules/entries.json); ledger lines 307071:A:1, 307099:A:1. The Chickens of Sundown on the Shire: objective allies each player takes control of
// (a claimed objective in his play area), and Duchess, an objective she is attached to one of his heroes (claimed, as an attached claimed objective is, so she leaves play with him).
import type { Instruction } from "../../../../catalog/boundary.ts";

import { currentCause, UNATTRIBUTED } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { printedOf } from "../../../core/printed.ts";
import { nextUint } from "../../../core/seed.ts";
import { inPlay, updateCard, type ScenarioState } from "../../../core/state.ts";
import { attachTo, moveCard } from "../../../core/zones.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { attachBlocked, restrictedLoad } from "../../../interpret/restrictions.ts";
import { enforceRestricted, restrictedLimit } from "../../../player/attach.ts";
import { askTarget } from "../../../windows/choices.ts";
import { queueEvent } from "../../../windows/queue.ts";
import type { Focus } from "../../index.ts";

type Take = Extract<Instruction, { verb: "SundownTakeChicken" }>;
type Trade = Extract<Instruction, { verb: "SundownTradeChicken" }>;

// The answer that keeps the Chicken held.
const NONE = "none";

function isChicken(state: ScenarioState, id: string, ctx: ReduceContext): boolean {
  const card = state.cards[id];
  if (!card) return false;
  const printed = printedOf(ctx.cards, card.code);
  return printed.type === "objective" && printed.traits.includes("Chicken");
}

/** The Chickens lying set aside, in card id order. */
function setAsideChickens(state: ScenarioState, ctx: ReduceContext): string[] {
  return Object.values(state.cards)
    .filter((card) => card.zone === "setAside" && isChicken(state, card.id, ctx))
    .map((card) => card.id)
    .sort();
}

/** The Chickens in play the player controls. */
export function chickensOf(state: ScenarioState, seat: number, ctx: ReduceContext): string[] {
  return Object.values(state.cards)
    .filter((card) => card.controller === seat && inPlay(card.zone) && isChicken(state, card.id, ctx))
    .map((card) => card.id)
    .sort();
}

/** Duchess is an objective with no hit points: she is attached to a hero instead of lying in the play area. */
function attaches(state: ScenarioState, id: string, ctx: ReduceContext): boolean {
  return printedOf(ctx.cards, state.cards[id]?.code ?? "").health == null;
}

/** The heroes Duchess may go to: those that can take another restricted attachment, else any hero that may have her, where rr.restricted then discards one (Readings, 307071:A:1). */
function hostChoices(state: ScenarioState, id: string, seat: number, ctx: ReduceContext): string[] {
  const code = state.cards[id]?.code ?? "";
  const heroes = (state.seats[seat]?.heroes ?? []).filter((hero) => !attachBlocked(state, ctx, hero, code));
  const roomy = heroes.filter((hero) => restrictedLoad(state, hero, ctx) < restrictedLimit(state, hero));
  return roomy.length > 0 ? roomy : heroes;
}

/** The Chicken enters play under the player, Duchess on the hero `host`. */
function give(state: ScenarioState, id: string, seat: number, host: string | undefined, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const attached = attaches(state, id, ctx) && host != null;
  const moved = attached ? attachTo(moveCard(state, id, { zone: "attached" }), id, host) : moveCard(state, id, { zone: "play", seat });
  const held = updateCard(moved, id, { face: "up", controller: seat, claimed: true });
  const entered = queueEvent(held, { trigger: "enteredPlay", seat, cardId: id });
  return attached ? enforceRestricted(entered, host, ctx, steps) : entered;
}

/** A Chicken put back aside by a trade: no card leaves play, so its events are not heard (307099:A:1). */
function putAside(state: ScenarioState, id: string): ScenarioState {
  const moved = updateCard(moveCard(state, id, { zone: "setAside" }), id, { claimed: undefined, controller: null, damage: 0, exhausted: false });
  return { ...moved, pendingEvents: state.pendingEvents };
}

/** SundownTakeChicken: a random set aside Chicken goes to the acting player (307099:A:1). */
export function takeChicken(state: ScenarioState, instruction: Take, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  let next = state;
  let id = instruction.card;
  if (!id) {
    const pool = setAsideChickens(state, ctx);
    if (pool.length === 0) return state;
    id = pool[nextUint(state.seed, state.seedCursor) % pool.length];
    next = { ...state, seedCursor: state.seedCursor + 1 };
  }
  if (!id) return next;
  if (!attaches(next, id, ctx)) return give(next, id, focus.seat, undefined, ctx, steps);
  const hosts = hostChoices(next, id, focus.seat, ctx);
  const host = focus.chosen && hosts.includes(focus.chosen) ? focus.chosen : hosts.length === 1 ? hosts[0] : undefined;
  if (host == null && hosts.length > 1) return askTarget(next, { instruction: { ...instruction, card: id }, seat: focus.seat, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, hosts);
  return give(next, id, focus.seat, host, ctx, steps);
}

/**
 * SundownTradeChicken: the acting player may trade the Chicken he holds for a set aside one, or swap it with another player's (307099:A:1; a trade with another player is the acting player's offer, the table agreeing by choosing it).
 * `card` is the Chicken chosen and `held` the player's own while the player whose hero Duchess joins chooses it.
 */
export function tradeChicken(state: ScenarioState, instruction: Trade, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const cause = currentCause(steps, UNATTRIBUTED);
  const mine = instruction.held ?? chickensOf(state, focus.seat, ctx)[0];
  if (!mine) return state;
  let wanted = instruction.card;
  if (!wanted) {
    const others = state.seats.flatMap((_, seat) => (seat === focus.seat ? [] : chickensOf(state, seat, ctx)));
    const options = [...setAsideChickens(state, ctx), ...others];
    if (options.length === 0) return state;
    if (!focus.chosen) return askTarget(state, { instruction, seat: focus.seat, chosen: null, cause }, [...options, NONE]);
    if (focus.chosen === NONE || !options.includes(focus.chosen)) return state;
    wanted = focus.chosen;
  }
  const card = state.cards[wanted];
  if (!card) return state;
  const other = card.zone === "setAside" ? null : (card.controller ?? null);
  // Duchess, when she is part of the trade, is put on a hero of the player who receives her, who chooses it.
  const duchess = attaches(state, wanted, ctx) ? { id: wanted, seat: focus.seat } : other != null && attaches(state, mine, ctx) ? { id: mine, seat: other } : null;
  let host: string | undefined;
  if (duchess) {
    const hosts = hostChoices(state, duchess.id, duchess.seat, ctx);
    host = instruction.card && focus.chosen && hosts.includes(focus.chosen) ? focus.chosen : hosts.length === 1 ? hosts[0] : undefined;
    if (host == null && hosts.length > 1) return askTarget(state, { instruction: { ...instruction, card: wanted, held: mine }, seat: duchess.seat, chosen: null, cause }, hosts);
  }
  const hostFor = (id: string): string | undefined => (duchess?.id === id ? host : undefined);
  let next = putAside(state, mine);
  if (other != null) next = putAside(next, wanted);
  next = give(next, wanted, focus.seat, hostFor(wanted), ctx, steps);
  return other != null ? give(next, mine, other, hostFor(mine), ctx, steps) : next;
}
