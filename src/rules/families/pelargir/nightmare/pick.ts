// Rules: ats.underworld, rr.attachment-cards (data/rules/entries.json); ledger lines 902203:A:1, 902205:A:1.
// The Pick filters the Steward's Fear Nightmare adds (the family's `pick` hook, after the core's own filters): `stacked` (a card with a facedown card underneath it) and `assassinated` (the hero that carries Assassination, any hero when none is attached).
import type { PickSpec } from "../../../../catalog/boundary.ts";

import type { ScenarioState } from "../../../core/state.ts";
import { noResourcesMatches } from "../no-resources.ts";

/** The hero Assassination (902203) is attached to, or null when none is. */
export function assassinatedHero(state: ScenarioState): string | null {
  const plot = Object.values(state.cards).find((card) => card.code === "902203" && card.zone === "attached" && card.host != null);
  return plot?.host ?? null;
}

/** False when the card does not pass `hasResources: false`, `stacked` or `assassinated`; true leaves the other filters to decide. */
export function pelargirPickMatches(state: ScenarioState, id: string, spec: PickSpec): boolean {
  if (!noResourcesMatches(state, id, spec)) return false;
  if (spec.stacked && !Object.values(state.cards).some((card) => card.zone === "under" && card.face === "down" && card.host === id)) return false;
  if (spec.assassinated) {
    const hero = assassinatedHero(state);
    if (hero != null && hero !== id) return false;
  }
  return true;
}
