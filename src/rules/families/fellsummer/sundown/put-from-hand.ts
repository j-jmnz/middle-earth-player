// Rules: rr.play-and-put-into-play, rr.attachment-cards (data/rules/entries.json); ledger line 307099:A:1. "Put a card in their hand into play": an ally, an attachment with a legal host or a side quest of the acting player's hand, or none. It is not played.
import { currentCause, UNATTRIBUTED } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { printedOf } from "../../../core/printed.ts";
import type { ScenarioState } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { askTarget } from "../../../windows/choices.ts";
import { playPlaces } from "../../attachments/play.ts";
import { canEnter } from "../../play/enter.ts";
import { markPicked, queueFront } from "../../play/refs.ts";
import { playBlocked } from "../../sidequests/contract.ts";
import type { Focus } from "../../index.ts";
import type { Instruction } from "../../../../catalog/boundary.ts";

const NONE = "none";

function canPut(state: ScenarioState, id: string, seat: number, ctx: ReduceContext): boolean {
  const card = state.cards[id];
  if (!card) return false;
  const printed = printedOf(ctx.cards, card.code);
  if (printed.type === "attachment") return playPlaces(state, seat, card.code, ctx, { byEffect: true, cardId: id }).length > 0;
  if (printed.type === "player-side-quest") return !playBlocked(state, id, seat, ctx, true);
  return canEnter(state, id, ctx);
}

export function putCardFromHand(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const options = (state.seats[focus.seat]?.hand ?? []).filter((id) => canPut(state, id, focus.seat, ctx));
  if (options.length === 0 || focus.chosen === NONE) return state;
  const cause = currentCause(steps, UNATTRIBUTED);
  if (!focus.chosen || !options.includes(focus.chosen)) return askTarget(state, { instruction, seat: focus.seat, chosen: null, cause }, [...options, NONE]);
  return queueFront(markPicked(state, focus.chosen), [{ instruction: { verb: "PutIntoPlay", card: "picked" }, seat: focus.seat, chosen: null, cause }]);
}
