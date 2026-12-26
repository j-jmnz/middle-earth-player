// Rules: rr.cannot, rr.active-location (data/rules/entries.json); ledger lines 307092:A:2, 307095:A:2, 309073:B:1, 310103:A:1. The bars a card holds against a move to a zone, each with its one reader.
import { flagged, type ScenarioState } from "./state.ts";

// A card that "cannot leave the staging area" and has not lost that bar (a stage or an effect that removes it sets `losesCannotLeaveStaging`). `moveCard` (zones.ts), the optional engagement of the Harad family and `optionalEnemies` (quest/quest.ts, which leaves such an enemy out of the optional engagement offer) read it.
export function cannotLeaveStaging(state: ScenarioState, id: string): boolean {
  return flagged(state, id, "cannotLeaveStaging") && !flagged(state, id, "losesCannotLeaveStaging");
}

const GIRDLEY_ISLAND = "309060";

// "Cannot become the active location" holds against every way: travel, a player card's effect and an encounter card's effect. One flag, `cannotBecomeActive`, and this one reader. A card that holds it cannot become active (Sandbank; the location a
// Forest card is attached to). While the table holds it, no location but Girdley Island can ("Locations other than Girdley Island cannot become the active location", 309073:B:1, the only card that holds it so): the table form reaches a location
// out of play, which no filter of holders does.
export function cannotBecomeActive(state: ScenarioState, id: string): boolean {
  if (state.modifiers.length === 0) return false;
  return flagged(state, id, "cannotBecomeActive") || (flagged(state, "table", "cannotBecomeActive") && state.cards[id]?.code !== GIRDLEY_ISLAND);
}
