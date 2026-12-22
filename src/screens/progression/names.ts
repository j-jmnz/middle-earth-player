// Names a progression's screens read from the data: a cycle's or a box's name for a heading, a scenario's name, the cards a step adds. Pure over the data they are handed; the screens give them the catalog.
import { campaignOf, scenarioName } from "../data/campaign-data";
import { printedIn, type PrintedRow } from "../../catalog/collection";

/** The name of a cycle or box: the campaign's own name, else its id. */
export function groupName(campaignId: string): string {
  return campaignOf(campaignId)?.name ?? campaignId;
}

export { scenarioName };

/** The deck-legal player cards the packs add to a pool that holds `held`: a card printed in one of the packs and in none the pool had. A reprint box (a Starter Deck, the Revised Core Set) adds
 * the cards the player has not met, whichever product printed them first. */
export function newCardsOf<T extends PrintedRow>(rows: readonly T[], packs: readonly string[], held: ReadonlySet<string>): T[] {
  if (packs.length === 0) return [];
  return rows.filter((row) => {
    const printed = printedIn(row);
    return printed.some((pack) => packs.includes(pack)) && !printed.some((pack) => held.has(pack));
  });
}
