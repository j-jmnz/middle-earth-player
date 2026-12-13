// Rules: rr.modifiers (data/rules/entries.json); ledger line 502025:A:2. The flag `defenseFromAttack`: the character uses its Attack instead of its Defense while a modifier of it holds.
import type { CardInstance, ScenarioState } from "../../../core/state.ts";
import { modifierActive } from "../../../core/state.ts";

/** Whether a modifier now holds that makes the character use its Attack in place of its Defense. */
export function defenseFromAttack(state: ScenarioState, instance: CardInstance): boolean {
  return state.modifiers.length > 0 && state.modifiers.some((modifier) => modifier.stat === "defenseFromAttack" && modifier.instanceId === instance.id && modifier.amount > 0 && modifierActive(state, modifier));
}
