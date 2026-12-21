// Names a progression's screens read from the data: a cycle's or a box's name for a heading, a scenario's name, the cards a pack adds. Pure over the data they are handed; the screens give them the catalog.
import { campaignOf, scenarioName } from "../data/campaign-data";
import type { PoolEntry } from "../pool/cache";

/** The name of a cycle or box: the campaign's own name, else its id. */
export function groupName(campaignId: string): string {
  return campaignOf(campaignId)?.name ?? campaignId;
}

export { scenarioName };

/** How many deck-legal player cards the packs add: each card once, counted in the pack it was first printed in. */
export function newCardCount(rows: readonly Pick<PoolEntry, "packCode">[], packs: readonly string[]): number {
  const held = new Set(packs);
  return rows.filter((row) => held.has(row.packCode)).length;
}
