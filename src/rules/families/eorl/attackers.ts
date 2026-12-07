// Rules: rr.damage, rr.step-6-8-3 (data/rules/entries.json); ledger line 300041:A:1.
// "Orc Battalion cannot take combat damage while being attacked by fewer than 3 characters": the card's constant holds `needsAttackers` (3) on it, and the damage an attack deals is barred while the attack in progress against it has fewer characters taking part
// (the attackers declared that are still in play). Asked where a card takes damage (families/defense/damage.ts damageBarred); a card with no such flag, and any damage that is not combat damage, passes at the first check.
import type { ScenarioState } from "../../core/state.ts";
import { heldAmount, inPlay } from "../../core/state.ts";

/** The characters in play that attack the enemy now (the player attack in progress against it), 0 when none. */
export function attackersNow(state: ScenarioState, id: string): number {
  const strike = state.pendingStrike;
  return strike?.enemyId === id ? strike.attackerIds.filter((attackerId) => inPlay(state.cards[attackerId]?.zone ?? "removed")).length : 0;
}

/** Whether the combat damage to the card is barred: it needs more attackers than the player attack against it now has. */
export function attackersShort(state: ScenarioState, id: string, source: string): boolean {
  if (source !== "combat" || state.pendingStrike?.enemyId !== id || state.modifiers.length === 0) return false;
  const needed = heldAmount(state, id, "needsAttackers");
  return needed > 0 && attackersNow(state, id) < needed;
}
