// Rules: ledger line 501045:A:3. DamageHostOfPicked: the card the last picked attachment is attached to takes damage from the encounter card that names it.
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import { currentCause, UNATTRIBUTED } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { placeDamage } from "../../../core/damage.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { lastPicked } from "../../../interpret/player-verbs.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";

/** "Deal 1 damage to its attached character": nothing when the last picked card has no host. */
export function damageHostOfPicked(state: ScenarioState, instruction: InstructionOf<"DamageHostOfPicked">, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const host = state.cards[lastPicked(state)]?.host;
  return host && state.cards[host] ? placeDamage(state, host, instruction.amount, ctx.cards, steps, "framework", currentCause(steps, UNATTRIBUTED)) : state;
}
