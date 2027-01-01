// Rules: rr.damage, rr.the-word-choose, rr.in-player-order (data/rules/entries.json); Redhorn Pass (142029:A:2).
//
// AssignDamage: "each player assigns X damage among characters he controls". The first call queues one assignment for each player
// in player order; each assignment places one damage at a time on the card its player chooses (one candidate is taken without
// asking) and queues itself again with one damage fewer; with `single` the chosen card takes all of it at once.
import type { Condition, Instruction } from "../../../catalog/boundary.ts";

import { frameScope, resolveAmount } from "../../interpret/amounts.ts";
import { askTarget } from "../../windows/choices.ts";
import { currentCause, UNATTRIBUTED } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { discardDestination } from "../../core/destroy.ts";
import { placeDamage } from "../../core/keywords.ts";
import { modifiedStat } from "../../core/modified-stat.ts";
import { isCharacterType, printedOf } from "../../core/printed.ts";
import { archeryFocused } from "../nightmare/heirs.ts";
import { assignableDamage } from "../../core/damage.ts";
import { damageBarred } from "../defense/damage.ts";
import { exhaustCard } from "../../interpret/player-verbs.ts";
import { discardFromHand, moveCard } from "../../core/zones.ts";
import { pickCandidates } from "../../interpret/pick.ts";
import type { ScenarioState } from "../../core/state.ts";
import { inPlay, livingSeats } from "../../core/state.ts";
import type { Focus } from "../index.ts";
import { firstPlayerFor } from "../breaking/areas.ts";
import { effectData } from "../encounter/moves.ts";
import { queueFront } from "../play/refs.ts";
import { patchTop } from "../../windows/windows.ts";

type Assign = Extract<Instruction, { verb: "AssignDamage" }>;

export function assignDamage(state: ScenarioState, instruction: Assign, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const cause = currentCause(steps, UNATTRIBUTED);
  if (instruction.left == null) {
    const total = resolveAmount(state, instruction.amount, frameScope(state, focus.seat, focus.sourceId), ctx);
    if (total <= 0) return state;
    // `pick.who: firstPlayer`: the first player assigns it, whoever the effect runs for ("the first player assigns X damage", 22127:A:2, hrd.archery).
    const first = instruction.pick.who === "firstPlayer";
    const seats = instruction.who === "eachSeat" ? livingSeats(state) : [first ? firstPlayerFor(state, focus.seat) : focus.seat];
    return queueFront(state, seats.map((seat) => ({ instruction: { ...instruction, who: undefined, ...(first ? { pick: { ...instruction.pick, who: undefined } } : {}), left: total, of: total }, seat, chosen: null, cause })));
  }
  if (instruction.left <= 0) return state;
  // A character that takes no damage from this card (Bilbo Baggins in the riddle area, rr.cannot) is not one to choose.
  // A total divided point by point is not over-assigned (ruling 3.132): a character with no hit point left is not one to choose either, and with none the rest is lost. `single` is one card's damage, not a division.
  const room = (id: string) => instruction.single === true || !isCharacterType(printedOf(ctx.cards, state.cards[id]?.code ?? "")) || assignableDamage(state, id, ctx.cards, focus.sourceId) > 0;
  const options = pickCandidates(state, instruction.pick, focus.seat, [], focus.sourceId, ctx).filter((id) => inPlay(state.cards[id]?.zone ?? "removed") && !damageBarred(state, id, "framework", focus.sourceId) && room(id));
  if (options.length === 0) return state;
  const chosen = focus.chosen && options.includes(focus.chosen) ? focus.chosen : options.length === 1 ? options[0] : undefined;
  if (!chosen) return effectData(state) ? askTarget(state, { instruction, seat: focus.seat, chosen: null, cause }, options) : state;
  // `single`: the one card chosen takes all that is left (04072:A:3 "assigns 3 damage to 1 character").
  if (instruction.single === true) return exhaustDamaged(placeDamage(state, chosen, instruction.left, ctx.cards, steps, "framework", cause), chosen, instruction, state);
  const dealt = exhaustDamaged(placeDamage(state, chosen, 1, ctx.cards, steps, "framework", cause), chosen, instruction, state);
  if (instruction.left <= 1) return dealt;
  return queueFront(dealt, [{ instruction: { ...instruction, left: instruction.left - 1 }, seat: focus.seat, chosen: focusedOn(dealt, chosen, instruction, ctx), cause }]);
}

// `archeryFocus` (Ithilien Overlook, 902005:A:2) holds for an assignment of the archery total made one damage at a time (Obsidian Arrows, 902008:A:1): the next damage goes on the same character while it is alive; once it is destroyed the player chooses again.
function focusedOn(state: ScenarioState, id: string, instruction: Assign, ctx: ReduceContext): string | null {
  const total = typeof instruction.amount === "object" && "archeryTotal" in instruction.amount;
  const card = state.cards[id];
  if (!total || !archeryFocused(state) || !card || !inPlay(card.zone)) return null;
  return card.damage < modifiedStat(state, card, "hitPoints", ctx.cards) ? id : null;
}

// `exhaust`: "Exhaust each character damaged by this effect" (22105:A:1): a character that took damage from the assignment is exhausted.
function exhaustDamaged(after: ScenarioState, id: string, instruction: Assign, before: ScenarioState): ScenarioState {
  return instruction.exhaust === true && (after.cards[id]?.damage ?? 0) > (before.cards[id]?.damage ?? 0) ? exhaustCard(after, id) : after;
}

// DiscardEach: each card that matches goes to the pile DiscardPicked sends one to (core/destroy.ts discardDestination); with `different` in its filter the cards the effect has picked stay ("choose 1 card from your hand and discard the rest", 51129:A:1). The effect counts the cards it discarded (the `noneDiscarded` condition).
export function discardEach(state: ScenarioState, instruction: Extract<Instruction, { verb: "DiscardEach" }>, focus: Focus, ctx: ReduceContext): ScenarioState {
  let next = state;
  let count = 0;
  for (const id of pickCandidates(state, instruction.pick, focus.seat, effectData(state)?.picked ?? [], focus.sourceId, ctx, undefined, undefined, false, { discards: true })) {
    const card = next.cards[id];
    const to = card ? discardDestination(card, printedOf(ctx.cards, card.code)) : null;
    if (!card || !to) continue;
    // A card from a hand is "discarded from your hand" (01079:A:1, Eyes of the Forest, makes each player discard the events in his).
    next = card.zone === "hand" && to.zone === "discard" ? discardFromHand(next, id, to.seat) : moveCard(next, id, to);
    count += 1;
  }
  return countDiscarded(next, count);
}

/** The running effect has discarded `count` more cards (a Discard of a card in play counts too: "Discard Tom Bombadil. Then, shuffle ...", 147022:A:1, rr.then). */
export function countDiscarded(state: ScenarioState, count: number): ScenarioState {
  const data = count > 0 ? effectData(state) : undefined;
  return data ? patchTop(state, { data: { ...data, discardedCount: (data.discardedCount ?? 0) + count } }) : state;
}

/** The `noneDiscarded` condition: the running effect's DiscardEach has discarded no card and DiscardFromDeck has discarded none from a deck (Great Bridge, 50222:A:2). Null for any other condition. */
export function noneDiscarded(state: ScenarioState, condition: Condition): boolean | null {
  if (condition.kind !== "noneDiscarded") return null;
  const data = effectData(state);
  return (data?.discardedCount ?? 0) === 0 && (condition.fromPlay === true || (data?.discardedFromDecks ?? []).length === 0);
}
