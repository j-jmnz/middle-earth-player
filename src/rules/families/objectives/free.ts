// Rules: rr.guarded (data/rules/entries.json); ledger lines 01108:A:2, 12134:A:2.
import type { ScenarioState } from "../../core/state.ts";
import { inPlay } from "../../core/state.ts";

/** The encounter card in play that guards the objective (attached to it, still hosted by it), or undefined. Only an encounter card still hosted by the objective and in play guards it (Iron Shackles sent to a deck is not). */
export function guardOf(state: ScenarioState, id: string): string | undefined {
  return state.cards[id]?.attachments.find((other) => state.cards[other]?.host === id && inPlay(state.cards[other]?.zone ?? "removed"));
}

// An objective in the staging area with no encounter card attached to it is free of encounters, so it can be claimed (rr.guarded).
export function freeOfEncounters(state: ScenarioState, sourceId: string | null): boolean {
  return sourceId != null && state.cards[sourceId] != null && guardOf(state, sourceId) == null;
}
