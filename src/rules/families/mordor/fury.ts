// Rules: rr.destroy, rr.damage, rr.attachment-cards (data/rules/entries.json); ledger line 22019:A:2.
// "Forced: When attached enemy would be destroyed, heal all damage from it and discard Fury instead": the enemy that holds the flag `healsInsteadOfDestroyed` (granted by a constant record of the attachment, target host) is not destroyed; core/destroy.ts
// takes all damage off it and discards the attachment that granted the flag as any card leaves play (destroyCard: its own destination, its own announcements).
import type { CardInstance, ScenarioState } from "../../core/state.ts";
import { modifierActive } from "../../core/state.ts";

/** The card that makes the enemy heal instead of being destroyed (Fury), or null when the enemy holds no such flag (every other game: one flag test). */
export function healingSource(state: ScenarioState, instance: CardInstance): string | null {
  if (state.modifiers.length === 0) return null;
  const grant = state.modifiers.find((modifier) => modifier.stat === "healsInsteadOfDestroyed" && modifier.instanceId === instance.id && modifierActive(state, modifier));
  return grant && state.cards[grant.sourceId] ? grant.sourceId : null;
}
