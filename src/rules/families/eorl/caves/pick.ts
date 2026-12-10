// Rules: alep.cave (data/rules/entries.json); ledger lines 304131:A:1, 304133:A:1, 304134:A:1, 304136:A:1. The pick filter `atCave`: the card's controller has their token on the cave the source is on, or is attached to.
import type { ScenarioState } from "../../../core/state.ts";

/** Whether the card belongs to a player whose token is on the cave `sourceId` is (or the cave it is attached to). */
export function atCavePick(state: ScenarioState, id: string, sourceId: string | null): boolean {
  const caves = state.caves;
  // A player (the holders of a seat flag, `seat:<n>`) or a card a player controls.
  const controller = id.startsWith("seat:") ? Number(id.slice(5)) : (state.cards[id]?.controller ?? state.cards[id]?.owner);
  if (!caves || controller == null || sourceId == null) return false;
  const cave = caves.cells.includes(sourceId) ? sourceId : state.cards[sourceId]?.host;
  return cave != null && caves.at[controller] === cave;
}
