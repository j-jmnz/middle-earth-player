import { z } from "zod";

import { CAMPAIGN_GROUPS } from "./campaign-groups.ts";
import { originSchema } from "./origin.ts";

// The campaign's data files: data/campaigns/<id>.json, its starter decks and data/campaigns/index.json. The scenario files are in scenario-data.ts, which
// re-exports these so the catalog's callers import from one place.

// One printed row of a starter decklist: the card's name as the booklet prints it, its collector number, its type,
// how many copies, and the catalog code chosen for it.
export const starterRowSchema = z.strictObject({
  name: z.string().min(1),
  collector: z.number().int().positive(),
  type: z.enum(["hero", "ally", "attachment", "event"]),
  count: z.number().int().positive(),
  code: z.string().min(1),
});
// `span` is the rule span of the MEC109 booklet that prints the list (data/rules/index.json).
export const starterDeckSchema = z.strictObject({
  id: z.string().min(1),
  name: z.string().min(1),
  span: z.string().min(1),
  rows: z.array(starterRowSchema).min(1),
});
export type StarterRow = z.infer<typeof starterRowSchema>;
export type StarterDeckData = z.infer<typeof starterDeckSchema>;

export const campaignDataSchema = z.strictObject({
  id: z.string().min(1),
  name: z.string().min(1),
  // Absent on an official campaign; a fan-made one names its publisher's id (src/catalog/origin.ts).
  origin: originSchema.optional(),
  scenarios: z.array(z.string().min(1)),
  // "cycle": scenarios that belong to no campaign (Shadows of Mirkwood), played standalone only. Absent in a campaign's file.
  kind: z.literal("cycle").optional(),
  // A cycle built a scenario at a time: the titles of the ones it lists that are not built yet, in release order. The Scenarios tab shows each under Coming later.
  later: z.array(z.string().min(1)).optional(),
  // The campaign card of each scenario, by scenario id. Its Setup and Resolution lines are effect records. A cycle's file omits it (read as empty).
  campaignCards: z.record(z.string(), z.string().min(1)).default({}),
  // The booklet the campaign opens (src/screens/booklets/books.ts): the Fellowship's MEC109, the Learn to Play for Mirkwood
  // Paths, The Dark of Mirkwood's rulebook for the two-scenario campaign. A cycle names one only where its rules inserts are a booklet.
  bookletId: z.string().min(1).optional(),
  // A saga campaign carries the Ring-bearer and the Fellowship-sphere rules (the Fellowship of the Ring only). The others
  // are plain campaigns: no Ring-bearer, and Fellowship heroes are not allowed.
  saga: z.boolean(),
  // The campaign cards award XP the players spend on the log's scalable and upgradable cards (Dream-chaser, dcce.gaining-xp). Absent otherwise.
  xp: z.boolean().optional(),
  // The page of the campaign's booklet where a scenario's setup is printed, by scenario id. Only scenarios whose
  // `setup-<id>` span (data/rules/index.json) is in that booklet have one; the reader opens on it, otherwise on the saved
  // last page.
  bookletPages: z.record(z.string(), z.number().int().positive()).optional(),
  // Cards every scenario starts with, attached to the Ring-bearer. From the sources' player-1 play area. Empty outside a saga.
  prelude: z.array(z.strictObject({ code: z.string().min(1) })).default([]),
  // The two starter decks the booklet prints (data/starter-decks.json). The seed script reads them. Empty outside the Fellowship.
  starterDecks: z.array(starterDeckSchema),
});
export type CampaignData = z.infer<typeof campaignDataSchema>;

// data/campaigns/index.json: every campaign the list may name. A campaign without scenario files is listed locked, with
// the name and scenario count the sources give (scripts/data/normalize/campaigns.ts).
export const campaignIndexSchema = z.array(
  z.strictObject({
    id: z.string().min(1),
    name: z.string().min(1),
    // Absent on an official campaign (src/catalog/origin.ts).
    origin: originSchema.optional(),
    scenarioCount: z.number().int().positive(),
    playable: z.boolean(),
    // "campaign": played in Campaign Mode, listed on the Campaigns tab. "cycle": a grouping of scenarios that is part of no
    // campaign, listed only on the Scenarios tab.
    kind: z.enum(["campaign", "cycle"]),
    // The RCO product a locked campaign is printed in ("The Return of the King Saga Expansion"), the name the Scenarios tab gives
    // its tile; null for a built campaign (the Scenarios tab names its boxes, src/screens/data/campaign-data.ts) and for a cycle.
    box: z.string().min(1).nullable(),
    // The Scenarios tab's group: the core set and the cycles, the sagas, or the standalone packs (CAMPAIGN_GROUPS).
    group: z.enum(CAMPAIGN_GROUPS),
    // The US release of the product that first printed its scenarios (YYYY-MM-DD).
    released: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    // The order every list shows the entries in, from 1: by group, then by release (scripts/data/normalize/campaigns.ts, withPositions).
    position: z.number().int().positive(),
  }),
);
export type CampaignIndexEntry = z.infer<typeof campaignIndexSchema>[number];
