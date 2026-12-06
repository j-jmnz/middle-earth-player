// Reads what `planFanMade` (fan-made-pictures.ts) needs from the checkout: the cards of data/cards that carry an origin, the pins of data/sources.json, the campaigns of data/campaigns/index.json and
// the pinned files in `.cache/pictures`. `pnpm webapp build` and `pnpm webapp fan-made push` both read it. With no fan-made card the plan is empty and nothing else is read.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { DATA_DIR, PICTURE_CACHE_DIR } from "../data/paths.ts";
import { planFanMade, type FanMadeCard, type FanMadePlan } from "./fan-made-pictures.ts";

type CampaignRow = { id: string; origin?: { publisher: string } | undefined };

/** Every card of data/cards that has an origin. */
export function fanMadeCards(cardsDir = path.join(DATA_DIR, "cards")): FanMadeCard[] {
  const cards: FanMadeCard[] = [];
  for (const file of readdirSync(cardsDir).filter((name) => name.endsWith(".json")).sort()) {
    for (const card of JSON.parse(readFileSync(path.join(cardsDir, file), "utf8")) as FanMadeCard[]) if (card.origin) cards.push(card);
  }
  return cards;
}

/** The plan of this checkout's fan-made pictures; throws, naming the sync command, when a pinned file is not in the cache at its pin. */
export function loadFanMade(dataDir = DATA_DIR, cacheDir = PICTURE_CACHE_DIR): FanMadePlan {
  const cards = fanMadeCards(path.join(dataDir, "cards"));
  if (cards.length === 0) return { pictures: [], shared: [], campaigns: {} };
  const sources = (JSON.parse(readFileSync(path.join(dataDir, "sources.json"), "utf8")) as { sources: Parameters<typeof planFanMade>[0]["sources"] }).sources;
  const campaigns = JSON.parse(readFileSync(path.join(dataDir, "campaigns", "index.json"), "utf8")) as CampaignRow[];
  return planFanMade({
    cards,
    sources,
    campaigns,
    read: (file) => {
      const at = path.join(cacheDir, file);
      return existsSync(at) ? new Uint8Array(readFileSync(at)) : null;
    },
  });
}
