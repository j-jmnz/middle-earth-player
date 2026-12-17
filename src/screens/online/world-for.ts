// The world of a scenario with the cards of a table's decks loaded (docs/architecture.md, Online session, The configuration): the standalone briefing's `loadWorld`, as the session's `WorldFor`. A scenario or box the device lacks is null.
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import type { WorldFor } from "../../campaign/online";
import { loadWorld } from "../../campaign/world";
import { EFFECTS } from "../../effects";
import { campaignOfScenario, scenarioOf } from "../data/campaign-data";

export const worldForCatalog = <TRun>(catalog: BaseSQLiteDatabase<"sync", TRun>): WorldFor => (scenarioId, codes) => {
  const scenario = scenarioOf(scenarioId);
  const campaign = campaignOfScenario(scenarioId);
  return scenario && campaign ? loadWorld(catalog, campaign, scenario, EFFECTS, codes) : null;
};
