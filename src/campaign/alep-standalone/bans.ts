// Rules: alep.saga-rules-the-scouring-of-the-shire (data/rules/entries.json); docs/scenarios/alep-standalone-scenarios/the-scouring-of-the-shire.md (Readings). The titles A Long-extended Party's standalone scenarios refuse in the loadout. Pure.
import type { TitleBan } from "../saga.ts";

// "No other Frodo Baggins and no card titled Saruman may be used" in The Scouring of the Shire: the scenario grants its own Frodo Baggins (500006) and puts Saruman (500007) into play.
const SCOURING_BANS: readonly TitleBan[] = [
  { title: "Frodo Baggins", types: null, rule: "alep.saga-rules-the-scouring-of-the-shire" },
  { title: "Saruman", types: null, rule: "alep.saga-rules-the-scouring-of-the-shire" },
];

/** The campaign of the standalone scenarios (data/campaigns/alep-standalone-scenarios.json). */
export const ALEP_STANDALONE_CAMPAIGN = "alep-standalone-scenarios";

/** The titles the players cannot use in this scenario of the standalone set. */
export function alepTitleBans(scenarioId: string): readonly TitleBan[] {
  return scenarioId === "the-scouring-of-the-shire" ? SCOURING_BANS : [];
}
