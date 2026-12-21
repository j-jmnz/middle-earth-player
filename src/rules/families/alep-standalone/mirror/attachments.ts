// Rules: alep.the-mirror-of-galadriel-retreat (data/rules/entries.json); ledger lines 506082:A:1, 506082:A:2.
// Shoddy Defenses: "for each attachment, either discard it or retreat". The attachments are read when the effect starts; the player chooses for each in turn.
import type { Instruction, InstructionOf } from "../../../../catalog/boundary.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { destroyCard } from "../../../core/keywords.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { inPlay, livingSeats } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import type { Focus } from "../../index.ts";
import { queueFront } from "../../play/refs.ts";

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
