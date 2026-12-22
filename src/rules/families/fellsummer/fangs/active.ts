// Rules: rr.active-location, rr.cannot (data/rules/entries.json); ledger line 309073:B:1 "Locations other than Girdley Island cannot become the active location". The bar holds against every way: travel, a player card's effect and an
// encounter card's effect. Read by the three places a card is made active (families/south/locations.ts, quest/places.ts, encounter/moves.ts).
import { flagged, type ScenarioState } from "../../../core/state.ts";

const GIRDLEY_ISLAND = "309060";

export function fangsNeverActive(state: ScenarioState, id: string): boolean {
  return flagged(state, "table", "fangsOnlyGirdley") && state.cards[id]?.code !== GIRDLEY_ISLAND;
}
