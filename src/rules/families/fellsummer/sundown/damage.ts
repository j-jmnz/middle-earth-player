// Rules: rr.damage, rr.defending-player (data/rules/entries.json); ledger lines 307072:A:2, 307073:A:1. Damage dealt by Hungry Wolf goes to a Chicken objective of the defending player, and only Chickens defend against Bloodfeather.
import type { DamageSource } from "../../../core/damage.ts";
import { flagged, inPlay, type ScenarioState } from "../../../core/state.ts";
import type { PrintedCard } from "../../../core/printed.ts";

/** The card that takes the damage an attack assigns to `assigned`: the defending player's Chicken (Duchess: her hero) when the attacker holds `sundownDamageToChicken`, or null when the damage stays ("if able"). Called by damageGoesTo (families/defense/damage.ts). */
export function chickenDamageTarget(state: ScenarioState, assigned: string, source?: DamageSource): string | null {
  const attack = state.pendingAttack;
  if (source !== "combat" || !attack || state.modifiers.length === 0 || !flagged(state, attack.enemyId, "sundownDamageToChicken") || flagged(state, assigned, "sundownChicken")) return null;
  const chicken = Object.values(state.cards).find((card) => card.controller === attack.seat && inPlay(card.zone) && flagged(state, card.id, "sundownChicken"));
  if (!chicken) return null;
  return chicken.host ?? chicken.id;
}

/** Why the character may not defend against the attack in progress, or null (307072:A:2). */
export function sundownDefense(state: ScenarioState, defender: PrintedCard): string | null {
  const attack = state.pendingAttack;
  if (!attack || state.modifiers.length === 0 || !flagged(state, attack.enemyId, "sundownChickenDefenders") || defender.traits.includes("Chicken")) return null;
  return "Only Chicken characters can be declared as defenders against this enemy";
}
