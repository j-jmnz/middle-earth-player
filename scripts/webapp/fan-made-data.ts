// Reads what `planFanMade` (fan-made-pictures.ts) needs from the checkout: the cards of data/cards that carry an origin, the pins of data/sources.json, the campaigns of data/campaigns/index.json and
// the pinned files in `.cache/pictures`. `pnpm webapp build`, `pnpm webapp fan-made push` and a release's pack (scripts/build/pack-scans.ts) read it. With no fan-made card the plan is empty and
// nothing else is read.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { DATA_DIR, PICTURE_CACHE_DIR } from "../data/paths.ts";
import { fanMadePins, planFanMade, type FanMadeCard, type FanMadePin, type FanMadePlan } from "./fan-made-pictures.ts";

type CampaignRow = { id: string; origin?: { publisher: string } | undefined };

/** Every card of data/cards that has an origin. */
export function fanMadeCards(cardsDir = path.join(DATA_DIR, "cards")): FanMadeCard[] {
  const cards: FanMadeCard[] = [];
  for (const file of readdirSync(cardsDir).filter((name) => name.endsWith(".json")).sort()) {
    for (const card of JSON.parse(readFileSync(path.join(cardsDir, file), "utf8")) as FanMadeCard[]) if (card.origin) cards.push(card);
  }
  return cards;
}

type Sources = Parameters<typeof planFanMade>[0]["sources"];
const sourcesOf = (dataDir: string): Sources => (JSON.parse(readFileSync(path.join(dataDir, "sources.json"), "utf8")) as { sources: Sources }).sources;

/** The pin of each side of this checkout's fan-made cards, with no file read from the cache. */
export function loadFanMadePins(dataDir = DATA_DIR): FanMadePin[] {
  const cards = fanMadeCards(path.join(dataDir, "cards"));
  return cards.length === 0 ? [] : fanMadePins({ cards, sources: sourcesOf(dataDir) });
}

/**
 * The plan of this checkout's fan-made pictures; throws, naming the sync command, when a pinned file is not in the cache at its pin. With `skipMissing` such a file is left out of the plan
 * instead (a release's pack: scripts/build/pack-fan-made.ts).
 */
export function loadFanMade(options: { dataDir?: string; cacheDir?: string; skipMissing?: boolean } = {}): FanMadePlan {
  const dataDir = options.dataDir ?? DATA_DIR;
  const cacheDir = options.cacheDir ?? PICTURE_CACHE_DIR;
  const cards = fanMadeCards(path.join(dataDir, "cards"));
  if (cards.length === 0) return { pictures: [], shared: [], campaigns: {} };
  const campaigns = JSON.parse(readFileSync(path.join(dataDir, "campaigns", "index.json"), "utf8")) as CampaignRow[];
  return planFanMade({
    cards,
    sources: sourcesOf(dataDir),
    campaigns,
    read: (file) => {
      const at = path.join(cacheDir, file);
      return existsSync(at) ? new Uint8Array(readFileSync(at)) : null;
    },
    skipMissing: options.skipMissing ?? false,
  });
}
