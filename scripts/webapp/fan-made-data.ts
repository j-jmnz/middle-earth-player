// Reads what `planFanMade` (fan-made-pictures.ts) needs from the checkout: the cards of data/cards that carry an origin, the pins of data/sources.json, the campaigns of data/campaigns/index.json and
// the pinned files in `.cache/pictures`. `pnpm webapp build`, `pnpm webapp fan-made push` and a release's pack (scripts/build/pack-scans.ts) read it; a release's pack and web build read it
// through `loadHeldFanMade`. With no fan-made card the plan is empty and
// nothing else is read.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { fetchFromSite, type GetFetch } from "../build/pack-fan-made.ts";
import { DATA_DIR, PICTURE_CACHE_DIR } from "../data/paths.ts";
import { sha256 } from "../data/sources/fetch.ts";
import type { Log } from "../log.ts";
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

/**
 * A release's plan, on a runner whose cache is empty (the asset mirror holds no fan-made file): each pinned file the cache lacks is first taken from the site (scripts/build/pack-fan-made.ts,
 * `fetchFromSite`), and a file neither holds is left out with one warning. A release's pack and web build (`PACK_FAN_MADE=1`) read this, so both list only what the site holds.
 */
export async function loadHeldFanMade(log: Pick<Log, "info" | "warn">, doFetch: GetFetch = (url, init) => fetch(url, init)): Promise<FanMadePlan> {
  await fetchFromSite({
    pins: loadFanMadePins().map((each) => ({ sha256: each.pin.sha256, file: each.file })),
    cached: (file, hash) => {
      const at = path.join(PICTURE_CACHE_DIR, file);
      return existsSync(at) && sha256(readFileSync(at)) === hash;
    },
    write: (file, body) => {
      mkdirSync(PICTURE_CACHE_DIR, { recursive: true });
      writeFileSync(path.join(PICTURE_CACHE_DIR, file), body);
    },
    doFetch,
    log,
  });
  return loadFanMade({ skipMissing: true });
}
