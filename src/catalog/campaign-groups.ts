// The groups the hubs list campaigns and cycles in, in their order: the core set and the cycles with their campaign expansions, the Hobbit
// and Lord of the Rings sagas, the standalone scenario packs (user report, issue #414; docs/brief.md, Screens). data/campaigns/index.json
// gives each its `group` (scripts/data/campaign-defs.ts).
export const CAMPAIGN_GROUPS = ["cycle", "saga", "standalone"] as const;
export type CampaignGroup = (typeof CAMPAIGN_GROUPS)[number];
