// Rules: rr.attachment-cards, rr.damage, alep.faq-309039 (data/rules/entries.json); ledger line 309044:A:2.
// Army of the Dead: the Fear attachment the last pick chose is an Oathbreaker ally attached to an enemy; the enemy takes damage and the ally returns to its controller's play area as an ally.
import type { Instruction } from "../../../catalog/boundary.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ScenarioState } from "../../core/state.ts";
import { updateCard } from "../../core/state.ts";
import { attachTo, moveCard } from "../../core/zones.ts";
import { lastPicked, placePlayerDamage } from "../../interpret/player-verbs.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { Focus } from "../index.ts";

/** ReturnFearAttachment: `damage` to the host of the picked attachment, then the attachment leaves the host and stays in play as an ally. Nothing for a card with no host. */
export function returnFearAttachment(state: ScenarioState, instruction: Extract<Instruction, { verb: "ReturnFearAttachment" }>, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const id = lastPicked(state);
  const card = state.cards[id];
  const host = card?.host ? state.cards[card.host] : undefined;
  if (!card || !host) return state;
  const damaged = placePlayerDamage(state, focus.seat, host.id, instruction.damage, ctx, steps, focus.sourceId);
  const current = damaged.cards[host.id];
  if (!current) return damaged;
  return updateCard(updateCard(damaged, host.id, { attachments: current.attachments.filter((other) => other !== id) }), id, { host: null });
}

/** AttachPickedToSource: the last picked card, in a hand, goes into its player's play area attached to the source; no eligibility, Guarded (X) or limit is read (309038:A:2). */
export function attachPickedToSource(state: ScenarioState, focus: Focus): ScenarioState {
  const id = lastPicked(state);
  const card = state.cards[id];
  const host = focus.sourceId ? state.cards[focus.sourceId] : undefined;
  if (!card || !host || card.zone !== "hand") return state;
  const seat = card.owner ?? focus.seat;
  return attachTo(moveCard(state, id, { zone: "play", seat }), id, host.id);
}
