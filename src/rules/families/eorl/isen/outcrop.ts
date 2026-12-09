// Rules: rr.attack-strength, rr.modifiers (data/rules/entries.json); ledger line 306201:A:3 (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md, West Bank and the enemies).
// A character declared as an attacker against an enemy that holds `damagesAttackers` (Defensive Outcrop's shadow) takes 1 damage.
import type { EngineStep } from "../../../core/intents.ts";
import type { GameEvent, ScenarioState } from "../../../core/state.ts";
import { flagged } from "../../../core/state.ts";
import { pushEffectFrame } from "../../../interpret/effect-frames.ts";

/** The declaration of an attacker against an enemy that holds `damagesAttackers`: the character takes 1 damage, in a frame of its own. Any other event, and any game with no such enemy, changes nothing. */
export function damageAttackers(state: ScenarioState, event: GameEvent, steps: EngineStep[]): ScenarioState {
  if (event.trigger !== "declaredAttacker" || event.cardId == null || event.other == null || state.modifiers.length === 0 || !flagged(state, event.other, "damagesAttackers")) return state;
  return pushEffectFrame(state, { frame: "forced", sourceId: event.other, actor: event.seat ?? state.firstPlayer, subject: event.cardId, peril: false, effectId: "306201:attackers", instructions: [{ verb: "DamageCard", amount: 1, target: "subject" }], cancel: null, blockCancel: null, cause: { effect: "306201:shadow:1", line: "306201:A:3" } }, steps);
}
