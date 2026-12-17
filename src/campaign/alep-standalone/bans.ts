// Rules: alep.saga-rules-the-scouring-of-the-shire (data/rules/entries.json); docs/scenarios/alep-standalone-scenarios/the-scouring-of-the-shire.md (Readings). The titles A Long-extended Party's standalone scenarios refuse in the loadout. Pure.
import type { TitleBan } from "../saga.ts";

// "No card titled Saruman may be used" in The Scouring of the Shire, which puts Saruman (500007) into play. "No other Frodo Baggins" is the granted-hero check of the loadout (`secondVersion`, campaign/loadout.ts), since the scenario grants its own Frodo Baggins (500006).
const SCOURING_BANS: readonly TitleBan[] = [
  { title: "Saruman", types: null, rule: "alep.saga-rules-the-scouring-of-the-shire" },
];

/** The campaign of the standalone scenarios (data/campaigns/alep-standalone-scenarios.json). */
export const ALEP_STANDALONE_CAMPAIGN = "alep-standalone-scenarios";

/** The titles the players cannot use in this scenario of the standalone set. */
export function alepTitleBans(scenarioId: string): readonly TitleBan[] {
  return scenarioId === "the-scouring-of-the-shire" ? SCOURING_BANS : [];
}
