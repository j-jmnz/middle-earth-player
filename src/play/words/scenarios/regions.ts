// Rules: alep.exploring-middle-earth (data/rules/entries.json). The words of the Travel sheet while The Nine are Abroad's Middle-earth Map is laid: the group moves to a region, it does not travel to a location. Pure.
import type { ScenarioState } from "../../../rules/core/state.ts";
import { freeMoveUsed } from "../../../rules/families/alep-standalone/regions/round.ts";

/** The note over the Travel sheet while the map is laid: what the move costs and that the group may move again; null with no map. */
export function regionMoveNote(game: ScenarioState): string | null {
  const regions = game.regions;
  if (!regions) return null;
  const cost = freeMoveUsed(game) ? `This move removes ${regions.easy ? "1 progress token" : "3 progress tokens"} from the main quest.` : "The first move of each round is free; each later one removes progress from the main quest.";
  return `The group's mark moves to the region north, east, south or west of its current region. ${cost} You may move again.`;
}
