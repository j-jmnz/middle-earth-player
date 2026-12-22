// Names a progression's screens read from the data: a cycle's or a box's name for a heading, a scenario's name. Pure over the data they are handed.
import { campaignOf, scenarioName } from "../data/campaign-data";

/** The name of a cycle or box: the campaign's own name, else its id. */
export function groupName(campaignId: string): string {
  return campaignOf(campaignId)?.name ?? campaignId;
}

export { scenarioName };
