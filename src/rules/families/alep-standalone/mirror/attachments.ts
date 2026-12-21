// Rules: alep.the-mirror-of-galadriel-retreat (data/rules/entries.json); ledger lines 506082:A:1, 506082:A:2, 505018:A:2.
// Shoddy Defenses: "for each attachment, either discard it or retreat". The attachments are read when the effect starts; the player chooses for each in turn.
import type { Instruction, InstructionOf } from "../../../../catalog/boundary.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { destroyCard } from "../../../core/keywords.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { inPlay, livingSeats, updateCard } from "../../../core/state.ts";
import { attachTo, moveCard } from "../../../core/zones.ts";
import { currentCause, UNATTRIBUTED } from "../../../core/cause.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { lastPicked } from "../../../interpret/player-verbs.ts";
import { attachRule, attachmentHostIds, enforceRestricted, hostTakesControl } from "../../../player/attach.ts";
import { askTarget } from "../../../windows/choices.ts";
import type { Focus } from "../../index.ts";
import { queueFront } from "../../play/refs.ts";
import { queueEvent } from "../../../windows/queue.ts";

// The attachments in play a seat controls.
function controlledBy(state: ScenarioState, seat: number, ctx: ReduceContext): string[] {
  return Object.values(state.cards)
    .filter((card) => card.host != null && card.controller === seat && inPlay(card.zone) && printedOf(ctx.cards, card.code).type === "attachment")
    .map((card) => card.id);
}

/** The player who controls the most attachments, the first of those tied from the acting player on in turn order; null with no living player. */
export function mostAttachmentsSeat(state: ScenarioState, from: number, ctx: ReduceContext): number | null {
  const seats = livingSeats(state);
  const ordered = [...seats.filter((seat) => seat >= from), ...seats.filter((seat) => seat < from)];
  let best: number | null = null;
  for (const seat of ordered) if (best === null || controlledBy(state, seat, ctx).length > controlledBy(state, best, ctx).length) best = seat;
  return best;
}

/** The condition `fewAttachments`: the player who controls the most attachments controls 3 or fewer. */
export function fewAttachments(state: ScenarioState, from: number, ctx: ReduceContext): boolean {
  const seat = mostAttachmentsSeat(state, from, ctx);
  return seat === null || controlledBy(state, seat, ctx).length <= 3;
}

/** DiscardOrRetreat: for each attachment (all the attachments the player who controls the most, or on the defending character) that player chooses to discard it or to retreat `amount`. */
export function discardOrRetreat(state: ScenarioState, instruction: InstructionOf<"DiscardOrRetreat">, focus: Focus, ctx: ReduceContext): ScenarioState {
  const defender = state.pendingAttack?.defenderId;
  const hosted = defender && !state.pendingAttack?.undefended ? state.cards[defender] : undefined;
  const seat = instruction.of === "defender" ? (hosted?.controller ?? null) : mostAttachmentsSeat(state, focus.seat, ctx);
  const ids = instruction.of === "defender" ? (hosted?.attachments ?? []).filter((id) => state.cards[id] && inPlay(state.cards[id].zone)) : seat === null ? [] : controlledBy(state, seat, ctx);
  if (seat === null || ids.length === 0) return state;
  const items = ids.map((id) => {
    const choose: Instruction = { verb: "Choose", who: "actor", options: [{ id: "discard", instructions: [{ verb: "DiscardAttachment", id }] }, { id: "retreat", instructions: [{ verb: "Retreat", amount: instruction.amount }] }] };
    return { instruction: choose, seat, chosen: null };
  });
  return queueFront(state, items);
}

/** DiscardAttachment (engine use): the attachment with this id is discarded from play. */
export function discardAttachment(state: ScenarioState, instruction: InstructionOf<"DiscardAttachment">, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const card = state.cards[instruction.id];
  return card && inPlay(card.zone) ? destroyCard(state, instruction.id, ctx.cards, steps) : state;
}

/**
 * AttachDiscarded: "That hero's owner may attach up to 2 attachments from their discard pile to it" (505018:A:2). The host is the last picked card (`host` after the first run);
 * its owner, not the acting player, chooses each attachment of their discard pile that may go on it, or stops with "none". Each chosen card attaches to the host.
 */
export function attachDiscarded(state: ScenarioState, instruction: InstructionOf<"AttachDiscarded">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const hostId = instruction.host ?? lastPicked(state);
  const host = state.cards[hostId];
  if (!host || !inPlay(host.zone) || instruction.upTo < 1) return state;
  const owner = host.owner ?? host.controller;
  if (owner == null) return state;
  const options = (state.seats[owner]?.discard ?? []).filter((id) => {
    const card = state.cards[id];
    // An attachment is an attachment card or a boon that prints "Attach to ..." (a treasure in the data).
    return card != null && (printedOf(ctx.cards, card.code).type === "attachment" || attachRule(ctx, card.code) != null) && attachmentHostIds(state, owner, card.code, ctx, { byEffect: true, cardId: id }).includes(hostId);
  });
  if (options.length === 0 || focus.chosen === "none") return state;
  const next = { ...instruction, host: hostId };
  const chosen = focus.chosen != null && options.includes(focus.chosen) ? focus.chosen : undefined;
  if (chosen == null) return askTarget(state, { instruction: next, seat: owner, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, [...options, "none"]);
  const placed = updateCard(moveCard(state, chosen, { zone: "play", seat: owner }), chosen, { exhausted: false });
  const attached = queueEvent(hostTakesControl(attachTo(placed, chosen, hostId), chosen, ctx), { trigger: "enteredPlay", seat: owner, cardId: chosen });
  return queueFront(enforceRestricted(attached, hostId, ctx, steps), [{ instruction: { ...next, upTo: instruction.upTo - 1 }, seat: owner, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }]);
}
