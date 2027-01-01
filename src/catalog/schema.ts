import { integer, primaryKey, sqliteTable, text, type SQLiteTable } from "drizzle-orm/sqlite-core";

import type { PrintedKeywords } from "./boundary.ts";

/** The stats the other side of a double-sided card prints in place of its front's: the Upgraded side of a ship-objective (dcce.scalable-upgradable), the Stormcaller's Campaign Mode only side, which adds its Victory and prints no Willpower (an enemy has none). */
// What side B prints when it is a card of another type than side A: a Wave objective of The Mirror of Galadriel flips to a Commander enemy or a Title treachery (card-facts.ts, `back`).
export type BackFace = { typeName: string; traits: string[]; isUnique: boolean; threat?: number; engagementCost?: number; attack?: number; defense?: number; victory?: number; statsX?: boolean; willpower?: number; health?: number; keywords?: Partial<PrintedKeywords> };
export type UpgradedStats = { willpower?: number; threat?: number; engagementCost?: number; attack: number; defense: number; health: number; victory?: number };

export const packs = sqliteTable("packs", {
  code: text("code").primaryKey(),
  name: text("name").notNull(),
  position: integer("position").notNull(),
  cyclePosition: integer("cycle_position").notNull(),
  available: integer("available", { mode: "boolean" }).notNull(),
  // The id of the fan-made publisher whose sets the pack holds (src/catalog/publishers.ts); null for an official pack. The same column is on `cards` and `campaigns`.
  origin: text("origin"),
});

export const campaigns = sqliteTable("campaigns", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  scenarioCount: integer("scenario_count").notNull(),
  // False for a campaign the list shows locked: no scenario of it is built.
  playable: integer("playable", { mode: "boolean" }).notNull(),
  // "campaign" (the Campaigns tab lists it) or "cycle" (scenarios that are part of no campaign: the Scenarios tab only).
  kind: text("kind", { enum: ["campaign", "cycle"] }).notNull(),
  // The RCO product a locked campaign is printed in, the Scenarios tab's name for its tile; null for a built campaign or a cycle.
  box: text("box"),
  // The US release of the product that starts it (YYYY-MM-DD).
  released: text("released").notNull(),
  // The order the hubs list the rows in: by group, then by the release that first printed the scenarios, the Lord of the Rings saga boxes together at the Fellowship's.
  position: integer("position").notNull(),
  origin: text("origin"),
});

export const cards = sqliteTable("cards", {
  code: text("code").primaryKey(),
  name: text("name").notNull(),
  packCode: text("pack_code").notNull(),
  packCodes: text("pack_codes", { mode: "json" }).$type<string[]>().notNull(),
  typeCode: text("type_code").notNull(),
  typeName: text("type_name").notNull(),
  sphereCode: text("sphere_code"),
  sphereName: text("sphere_name"),
  position: integer("position").notNull(),
  traits: text("traits"),
  isUnique: integer("is_unique", { mode: "boolean" }).notNull(),
  cost: text("cost"),
  deckLimit: integer("deck_limit"),
  quantity: integer("quantity").notNull(),
  threat: integer("threat"),
  willpower: integer("willpower"),
  attack: integer("attack"),
  defense: integer("defense"),
  health: integer("health"),
  quest: integer("quest"),
  victory: integer("victory"),
  engagementCost: integer("engagement_cost"),
  // The encounter set a card belongs to, and the campaign-card facts the engine reads (boon or burden, its burden set,
  // and the deck it joins when it is in the campaign pool).
  encounterSet: text("encounter_set"),
  // A quest card's stage as printed on its side A ("1A", "3A"); null for any other card.
  stage: text("stage"),
  campaignKind: text("campaign_kind"),
  burdenSet: text("burden_set"),
  backType: text("back_type"),
  // Null until the card's keywords have been read. An empty object means none.
  keywords: text("keywords", { mode: "json" }).$type<PrintedKeywords>(),
  // The stats the Upgraded side of a ship-objective prints (dcce.scalable-upgradable): the engine reads them for a card dealt on side B.
  upgraded: text("upgraded", { mode: "json" }).$type<UpgradedStats>(),
  text: text("text"),
  hasErrata: integer("has_errata", { mode: "boolean" }).notNull(),
  hasFlavor: integer("has_flavor", { mode: "boolean" }).notNull().default(false),
  errata: text("errata"),
  // The picture to download: a RingsDB path, or the full Hall of Beorn or DragnCards scan URL where RingsDB has none.
  imagesrc: text("imagesrc"),
  // Side B's picture to download, for a card the table shows on its B side (a quest stage, a campaign card): a scan URL, or null when no source has one.
  backImagesrc: text("back_imagesrc"),
  // The title side B prints when it differs from side A's (the four Storm the Castle stages); null where the source gives none.
  backName: text("back_name"),
  // The type, traits and stats side B prints when it is an enemy or a treachery, or a card of its own (BackFace); null elsewhere.
  backFace: text("back_face", { mode: "json" }).$type<BackFace>(),
  deckLegal: integer("deck_legal", { mode: "boolean" }).notNull(),
  campaignId: text("campaign_id").references(() => campaigns.id),
  // The id of the fan-made publisher that released the card (src/catalog/publishers.ts); null for an official card.
  origin: text("origin"),
  // The version of the publisher's set the card was read from (src/catalog/origin.ts); null for an official card.
  originVersion: text("origin_version"),
});

// The words of a card in another language than English (data/cards-es.json; docs/architecture.md, Spanish card text): one row a card side, by the card's code. A side holds only what passed the checks:
// a null name or text reads as the English one, and a side with neither has no row. Side B is the card's other side (cards.back_name, back_imagesrc).
export const cardWords = sqliteTable(
  "card_words",
  {
    code: text("code").notNull(),
    side: text("side").$type<"A" | "B">().notNull(),
    language: text("language").$type<"es">().notNull(),
    name: text("name"),
    // The traits as cards.traits writes them, and only on side A.
    traits: text("traits"),
    text: text("text"),
    // The shadow effect, which the English row's text does not hold (side A only).
    shadow: text("shadow"),
  },
  (table) => [primaryKey({ columns: [table.code, table.side, table.language] })],
);

export const meta = sqliteTable("meta", {
  packCode: text("pack_code").primaryKey(),
  fetchedAt: text("fetched_at").notNull(),
});

export const catalogTables: SQLiteTable[] = [packs, campaigns, cards, cardWords, meta];
