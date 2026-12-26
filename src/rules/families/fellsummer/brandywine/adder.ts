// Rules: rr.attachment-cards (data/rules/entries.json); ledger line 310100:A:2.
// Overbourn Adder: after it attacks, the defending character loses an Item attachment, or is discarded when it has none.
import { currentCause, UNATTRIBUTED } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { inPlay, type ScenarioState } from "../../../core/state.ts";
import { frameScope, refCard } from "../../../interpret/amounts.ts";
import { hasTrait } from "../../../interpret/conditions.ts";
import type { Focus } from "../../../interpret/family-manifest.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { askTarget } from "../../../windows/choices.ts";
import { moveEncounter } from "../../encounter/moves.ts";
import { markPicked } from "../../play/refs.ts";
import { queueFront } from "../../eorl/isen/queue.ts";

/** BrandywineAdderDiscard: the event's other card is the defender (none after an undefended attack). With one Item attachment there is no question. */
export function adderDiscard(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const id = focus.chosen ?? null;
  if (id) return moveEncounter(state, id, "discard", focus.seat, ctx, steps);
  const defenderId = refCard(state, "other", frameScope(state, focus.seat, focus.sourceId));
  const defender = defenderId ? state.cards[defenderId] : undefined;
  if (!defender || !inPlay(defender.zone)) return state;
  const items = defender.attachments.filter((other) => inPlay(state.cards[other]?.zone ?? "removed") && hasTrait(state, other, "Item", ctx));
  const only = items.length === 1 ? items[0] : undefined;
  if (only) return moveEncounter(state, only, "discard", focus.seat, ctx, steps);
  if (items.length === 0) return queueFront(markPicked(state, defender.id), focus.seat, [{ verb: "Discard", target: { kind: "picked" } }], steps);
  return askTarget(state, { instruction: { verb: "BrandywineAdderDiscard" }, seat: focus.seat, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, items);
}
