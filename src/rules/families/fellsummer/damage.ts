// Rules: rr.damage, rr.cancel, rr.response (data/rules/entries.json); ledger line 310081:A:3.
// Poisoned Darts: "Response: When the attached enemy would take any amount of damage, increase that amount by 1." The damage is offered to the Response once it is placed, before the enemy can be destroyed by it
// (the window a character's damage has, rr.cancel); the Response places the increase, and a player who declines leaves the damage as it was.
import type { Instruction } from "../../../catalog/boundary.ts";
import { currentCause, UNATTRIBUTED } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { updateCard } from "../../core/state.ts";
import { inPlay } from "../../core/zones.ts";
import { frameScope, refCard } from "../../interpret/amounts.ts";
import type { Focus } from "../../interpret/family-manifest.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";

/** IncreaseDamageDealt: the card the answered damage event is about takes `amount` more damage, with no new event, so the Response is not offered again for it. A destruction it brings about is the sweep's (rr.hit-points). */
export function increaseDamageDealt(state: ScenarioState, instruction: Extract<Instruction, { verb: "IncreaseDamageDealt" }>, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const id = refCard(state, "subject", frameScope(state, focus.seat, focus.sourceId));
  const card = id ? state.cards[id] : undefined;
  if (!card || !inPlay(card.zone) || printedOf(ctx.cards, card.code).type !== "enemy") return state;
  steps.push({ kind: "damage", targetId: card.id, amount: instruction.amount, cause: currentCause(steps, UNATTRIBUTED) });
  return updateCard(state, card.id, { damage: card.damage + instruction.amount });
}
