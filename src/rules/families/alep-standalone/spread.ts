// Rules: rr.damage, rr.step-6-4-3, rr.defending-player (data/rules/entries.json); ledger line 500026:A:1. "When Gang of Ruffians would deal damage during an attack, instead distribute that damage among characters controlled by the defending player": the damage of an attack by an enemy that holds `spreadsCombatDamage`
// is not placed on the defender; the defending player assigns it among their characters (AssignDamage, one damage at a time) in an effect frame of the enemy.
import { ruleCause } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import { flagged, type ScenarioState } from "../../core/state.ts";
import { pushEffectFrame } from "../../interpret/effect-frames.ts";

/** The state with the frame that distributes the `raw` damage, or null when the enemy does not spread its damage or the attack deals none. */
export function spreadDamage(state: ScenarioState, enemyId: string, raw: number, steps: EngineStep[]): ScenarioState | null {
  const seat = state.pendingAttack?.seat ?? state.cards[enemyId]?.controller;
  if (raw <= 0 || seat == null || !flagged(state, enemyId, "spreadsCombatDamage")) return null;
  return pushEffectFrame(state, { frame: "ResolveEffect", sourceId: enemyId, actor: seat, peril: false, effectId: "500026:spread", instructions: [{ verb: "AssignDamage", amount: raw, pick: { type: "character", control: "you" } }], picked: [], cancel: null, blockCancel: null, cause: ruleCause("rr.step-6-4-3") }, steps);
}
