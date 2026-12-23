// Rules: rr.card-types (data/rules/entries.json). The Living Woods (307081:A:1, docs/scenarios/fell-summer/secrets-of-the-old-forest.md): "Each location card (in and out of play) also has the enemy card type, with an engagement cost of 50, Attack equal to its Threat, and 0 Defense".
// The card is printed as an enemy with the mark `alsoLocation`, which every reader of the location type asks for (isLocationCard, hasType). Only the locations of the scenario's own encounter set take the mark: no other scenario deals them.
import type { PrintedCard } from "../../../core/printed.ts";

const ENCOUNTER_SET = "Secrets of the Old Forest";

export function enemyLocation(printed: PrintedCard): PrintedCard {
  if (printed.type !== "location" || printed.encounterSet !== ENCOUNTER_SET) return printed;
  // Grey Lady Poplar prints X for her quest points (a record sets them). No location has printed hit points (the publisher's FAQ): quest points stand for them.
  return { ...printed, type: "enemy", alsoLocation: true, engagementCost: 50, attack: printed.threat ?? 0, defense: 0, questPointsX: printed.questPointsX || printed.questPoints == null };
}
