// Reads what `planFanMade` (fan-made-pictures.ts) needs from the checkout: the cards of data/cards that carry an origin, the pins of data/sources.json, the campaigns of data/campaigns/index.json and
// the pinned files in `.cache/pictures`. `pnpm webapp build`, `pnpm webapp fan-made push` and a release's pack (scripts/build/pack-scans.ts) read it; a release's pack reads it through
// `loadHeldFanMade` and a release's web build through `loadSourcedFanMade`, since the runner's cache is empty. With no fan-made card the plan is empty and nothing else is read.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { fillCache, siteStore, type FanMadeStore, type GetFetch, type HeadFetch } from "../build/pack-fan-made.ts";
import { DATA_DIR, PICTURE_CACHE_DIR } from "../data/paths.ts";
import { fetchAtPin, fetchBytesRetrying, sha256 } from "../data/sources/fetch.ts";
import type { Log } from "../log.ts";
import { objectBody, type ApiFetch } from "./bucket-api.ts";
import { FAN_MADE_BUCKETS } from "./deploy-config.ts";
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

const cachedAtPin = (file: string, hash: string): boolean => {
  const at = path.join(PICTURE_CACHE_DIR, file);
  return existsSync(at) && sha256(readFileSync(at)) === hash;
};

const writeCached = (file: string, body: Uint8Array): void => {
  mkdirSync(PICTURE_CACHE_DIR, { recursive: true });
  writeFileSync(path.join(PICTURE_CACHE_DIR, file), body);
};

const fileOf = (pins: readonly FanMadePin[]) => pins.map((each) => ({ sha256: each.pin.sha256, file: each.file }));

/**
 * The store a release's pack reads: the production fan-made bucket when the environment has the Cloudflare secrets, so a release lists every pushed picture before its own web deploy makes the site
 * serve them (the release's web app job deploys after the builds); else the site. The bucket is read from Cloudflare's API in this process (bucket-api.ts). A file taken from the bucket is held, so
 * `holds` asks the bucket again only for a file the cache had.
 */
export function releaseStore(
  env: Readonly<Record<string, string | undefined>> = process.env,
  getFetch: GetFetch = (url, init) => fetch(url, init),
  headFetch: HeadFetch = (url, init) => fetch(url, init),
  apiFetch: ApiFetch = (url, init) => fetch(url, init),
): FanMadeStore {
  const token = env["CLOUDFLARE_API_TOKEN"];
  const id = env["CLOUDFLARE_ACCOUNT_ID"];
  if (!token || !id) return siteStore(getFetch, headFetch);
  const bucket = FAN_MADE_BUCKETS.production;
  const taken = new Set<string>();
  const get = async (hash: string): Promise<Uint8Array | null> => {
    const body = await objectBody(bucket, hash, { id, token }, apiFetch);
    if (body) taken.add(hash);
    return body;
  };
  return { name: bucket, get, holds: async (hash) => taken.has(hash) || (await get(hash)) !== null };
}

/**
 * A release pack's plan, on a runner whose cache is empty (the asset mirror holds no fan-made file): each pinned file the cache lacks is first taken from the store, and a file neither holds is left
 * out with one warning. The pack then keeps only the rows the store holds, so a phone or desktop build never offers a Download that fails.
 */
export async function loadHeldFanMade(store: FanMadeStore, log: Pick<Log, "info" | "warn">): Promise<FanMadePlan> {
  const absent = await fillCache({ pins: fileOf(loadFanMadePins()), cached: cachedAtPin, write: writeCached, store, log });
  if (absent.length > 0) log.warn(`${absent.length} fan-made picture file${absent.length === 1 ? " is" : "s are"} neither in .cache/pictures nor in ${store.name}, so ${absent.length === 1 ? "it is" : "they are"} not offered: run pnpm webapp fan-made push first`);
  return loadFanMade({ skipMissing: true });
}

/**
 * A release web build's plan, on a runner whose cache is empty. The web build lists every pinned picture, held by the site or not: `pnpm webapp deploy` binds the fan-made bucket only when the build
 * lists one, and checks first that the bucket holds it, so a list of only what the site serves would never bind it. Each file the cache lacks is taken from the site, or else from its pinned
 * source URL, checked against its pin; a file neither gives fails the build, naming the sync command.
 */
export async function loadSourcedFanMade(log: Log, doFetch: GetFetch = (url, init) => fetch(url, init)): Promise<FanMadePlan> {
  const pins = loadFanMadePins();
  const absent = new Set(await fillCache({ pins: fileOf(pins), cached: cachedAtPin, write: writeCached, store: siteStore(doFetch, (url, init) => fetch(url, init)), log }));
  const fromSource = [...new Map(pins.filter((each) => absent.has(each.pin.sha256)).map((each) => [each.pin.sha256, each] as const)).values()];
  for (const each of fromSource) {
    const { body, hash } = await fetchAtPin(each.pin.url, each.pin.sha256, (url) => fetchBytesRetrying(url, undefined, log), log);
    if (hash === each.pin.sha256) writeCached(each.file, body);
  }
  if (fromSource.length > 0) log.info(`${fromSource.length} fan-made picture file${fromSource.length === 1 ? "" : "s"} taken from their publisher's source into .cache/pictures`);
  return loadFanMade();
}
