// The ids the stats Worker's game row may name (docs/architecture.md, Statistics), written by the data build because the Worker imports nothing from src/. The Worker checks every field of a row against
// `stats/ids.generated.ts`; the app's client (`src/screens/stats/`) reads the same file to name a row's loss cause. Scenarios, heroes and the feat lists come from the
// share lists (share-lists.ts); a feat that no one game earns (a campaign log's: form "many") is not a row's feat.
import type { Card } from "../../src/catalog/card-facts.ts";
import { DIFFICULTIES } from "../../src/catalog/scenario-data.ts";
import { MODE_CARDS } from "../../src/campaign/xp.ts";

import type { ShareLists } from "./share-lists.ts";

/**
 * How a lost game ended, as a closed set: `threat` (a seat's threat reached the elimination level), `heroes` (the last hero was destroyed), `defeat` (every player was eliminated, or the scenario ends when
 * the last one falls), `resigned` (the players resigned), `quest` (the quest card's own loss line). The app maps its stored sentence to one (`causeGroup`, src/campaign/profile/endings.ts); a row never carries the sentence.
 */
export const LOSS_CAUSES = ["threat", "heroes", "defeat", "resigned", "quest"] as const;

const HEAD = "// Written by pnpm data build (scripts/data/stats-lists.ts). Do not edit.\n";
const q = JSON.stringify;

/** The printed names of the enemies a game may destroy (an enemy and a ship-enemy), sorted. */
export function enemyNames(cards: readonly Card[]): string[] {
  return [...new Set(cards.filter((card) => card.type === "enemy" || card.type === "ship-enemy").map((card) => card.name))].sort();
}

/** `stats/ids.generated.ts`. A list of words is one string split at a separator, so a long list is a line and not a screen. */
export function renderStatsIds(lists: ShareLists, cards: readonly Card[]): string {
  const set = (items: readonly string[], separator = " ") => `new Set(${q(items.join(separator))}.split(${q(separator)}))`;
  const tuple = (items: readonly string[]) => `[${items.map((item) => q(item)).join(", ")}] as const`;
  return [
    HEAD + "// The ids a game row may name (stats/report-schema.ts). `FEAT_IDS` holds the feats one game earns and the printed achievements; ENEMY_NAMES are printed names, so the separator is a bar.",
    "",
    `export const SCENARIO_IDS: ReadonlySet<string> = ${set(lists.scenarios.map((one) => one.id))};`,
    `export const HERO_CODES: ReadonlySet<string> = ${set(lists.heroes.map((one) => one.code))};`,
    `export const FEAT_IDS: ReadonlySet<string> = ${set([...lists.feats.filter((feat) => feat.form === "game").map((feat) => feat.id), ...lists.printed.map((one) => one.id)])};`,
    `export const ENEMY_NAMES: ReadonlySet<string> = ${set(enemyNames(cards), "|")};`,
    `export const LOSS_CAUSES = ${tuple(LOSS_CAUSES)};`,
    `export const DIFFICULTIES = ${tuple(DIFFICULTIES)};`,
    `export const MODE_CARDS = ${tuple(MODE_CARDS)};`,
    "",
  ].join("\n");
}
