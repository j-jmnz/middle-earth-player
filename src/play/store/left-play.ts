// Rules: rr.explored, rr.destroy (data/rules/entries.json). The word the last move's line uses for a card that left play (docs/design-system-table.md, Last move).
import type { EngineStep } from "../../rules/core/intents.ts";
import type { ScenarioState } from "../../rules/core/state.ts";

/**
 * "explored", "discarded", "defeated" or "destroyed" for the card a destroy step at `index` took out of play.
 * - The active location leaves play explored.
 * - Another location (one in the staging area, Breaking Isengard's Quest Action on Steaming Vent) is explored when it held progress: progress placed by
 *   this intent, or held from an earlier one that the sweep explores when its quest points drop (Goblin Gate under Ambush in the Night, 901402:B:2).
 *   A location with no progress was discarded by an effect. A location with progress that an effect discards also reads "explored": the steps do not
 *   say which, and exploring is the common case.
 * - An enemy (engaged or in the staging area) is defeated; any other card is destroyed.
 * With no `typeOf` (a telling that does not know card types) a location outside the active one reads as an enemy would.
 */
export function leftPlayVerb(before: ScenarioState, steps: readonly EngineStep[], index: number, targetId: string, typeOf?: (cardId: string) => string | null): string {
  const was = before.cards[targetId]?.zone;
  if (was === "activeLocation" || was === "secondActiveLocation") return "explored";
  if (typeOf?.(targetId) === "location") {
    const placed = steps.slice(0, index).some((earlier) => earlier.kind === "progress" && earlier.targetId === targetId && earlier.amount > 0);
    return placed || (before.cards[targetId]?.progress ?? 0) > 0 ? "explored" : "discarded";
  }
  return was === "engaged" || was === "staging" ? "defeated" : "destroyed";
}
