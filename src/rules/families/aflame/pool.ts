// Rules: rr.effects, rr.damage (data/rules/entries.json); ledger lines 904802:B:1, 11076:A:2 (Raid on the Grey Havens Nightmare). "Resources on Na'asiyah are considered to be on Captain Sahír, as well (and can be removed as if they were on him)": the stage holds the flag
// `resourcesPooled` on Na'asiyah and `pooledResources` on Captain Sahír. His total is his own resources and hers (the amount reads it), and a resource taken from him comes from his own first, then from hers.
import type { ScenarioState } from "../../core/state.ts";
import { flagged, inPlay, updateCard } from "../../core/state.ts";

/** The cards whose resources count on this one: those holding `resourcesPooled`, in play, while this card holds `pooledResources`. */
function sources(state: ScenarioState, id: string): string[] {
  if (!flagged(state, id, "pooledResources")) return [];
  return Object.values(state.cards).filter((card) => card.id !== id && inPlay(card.zone) && card.resources > 0 && flagged(state, card.id, "resourcesPooled")).map((card) => card.id);
}

/** The resources on the cards that count on this one. */
export function pooledOn(state: ScenarioState, id: string): number {
  return sources(state, id).reduce((sum, source) => sum + (state.cards[source]?.resources ?? 0), 0);
}

/** `amount` resources come off this card: its own first, then those of the cards that count on it. The state after and how many could not be taken. */
export function takeResources(state: ScenarioState, id: string, amount: number): { state: ScenarioState; left: number } {
  const card = state.cards[id];
  if (!card || amount <= 0) return { state, left: Math.max(0, amount) };
  const own = Math.min(card.resources, amount);
  let next = own > 0 ? updateCard(state, id, { resources: card.resources - own }) : state;
  let left = amount - own;
  for (const source of sources(state, id)) {
    if (left <= 0) break;
    const held = next.cards[source]?.resources ?? 0;
    const taken = Math.min(held, left);
    if (taken > 0) next = updateCard(next, source, { resources: held - taken });
    left -= taken;
  }
  return { state: next, left };
}
