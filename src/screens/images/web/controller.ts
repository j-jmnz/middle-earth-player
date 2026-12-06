// The web app's picture controller (docs/architecture.md, Web app): the request API, what the queue fetches next. `startPictures` runs once when the databases open (images/queue.canvaskit.ts). The groups
// of files are the kept entries of the settings (state.ts): a campaign, a deck, the music, the rules booklets; "everything" is the mode. The cache itself is the progress, so a launch works out what each group still lacks and
// goes on, and a release that changes a picture (a new file name) makes it missing again. Every network request goes through `fetch`, which the service worker answers and keeps (runner.ts). The
// state it shares is in session.ts, Remove in remove.ts and the page's events in window.ts.
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

// Loads the web variant of the scan map, which hands the whole map to ./packed.ts: a route chunk that first imports the map may load after the app has started.
import "../scan-map";
import { OFFLINE_LIST_FILE } from "../../../ui/web/offline-cache";
import { campaignIds } from "../../data/campaign-data";

import { campaignOfBriefing, campaignPictureCodes, nextScenario, scenarioPictureCodes } from "./codes";
import { picturesFixture } from "./e2e-fixture";
import { buildFiles, parseOfflineList } from "./files";
import { announceAll, heldKeys, isOnline, markHeld, setOnline } from "./here";
import { getPacked, setFanMade } from "./packed";
import { bytesOf, deckGroup, groupKind, keysOfCodes, missingOf, roomFor } from "./plan";
import { bindPicturePrefs } from "./prefs-store";
import { createRunner, type CacheStore } from "./runner";
import { entryKeys, estimate, everythingKeys, openFiles, permitted, resolveAsset, session, state, tell } from "./session";
import { withEntry, withoutEntry, withScenarios, type Entry, type Mode, type Which } from "./state";
import { askPersist, listenToPage } from "./window";

export { campaignKeys, entryKeys, everythingKeys, fileKeys } from "./session";
export { freedBy, freedByAll, removeEverything, removeFanMade, removeGroup, removeGroups } from "./remove";

type Db<TRun> = BaseSQLiteDatabase<"sync", TRun>;

/** A picture's size where the list gives none (a card scan packed at 1200 px is about this many bytes). */
const USUAL_PICTURE = 250 * 1024;
// Requests that came before the cache was read: replayed once it was, so a picture already kept is not fetched again.
let early: (() => void)[] = [];

async function loadList(): Promise<void> {
  let list = null;
  try {
    const response = await fetch(`/${OFFLINE_LIST_FILE}`);
    list = response.ok ? parseOfflineList(await response.json()) : null;
  } catch {
    list = null;
  }
  const fixture = picturesFixture();
  session.files = fixture ? buildFiles(fixture.packed, resolveAsset, fixture.list, location.origin) : buildFiles(getPacked(), resolveAsset, list, location.origin);
  setFanMade(session.files.fanAssets);
  if (Object.keys(session.files.fanAssets).length > 0) announceAll();
  state().setRuntime({ listed: fixture !== null || list !== null, listDone: true });
}

async function loadHeld(): Promise<void> {
  const cache = await openFiles();
  if (!cache) return;
  const keys: string[] = [];
  for (const request of await cache.keys()) {
    const key = session.files.keyOfUrl(request.url);
    if (key) keys.push(key);
  }
  markHeld(keys);
}

export const sizeOfKey = (key: string): number | null => session.files.sizeOf(key);
export const hasPicture = (key: string): boolean => session.files.has(key);

export function countHeld(keys: readonly string[]): number {
  let have = 0;
  const held = heldKeys();
  for (const key of keys) if (held.has(key)) have += 1;
  return have;
}

/** `origins` maps a fan-made campaign's id to its publisher's id. */
export type FanMade = { ids: readonly string[]; bytes: number; origins: Readonly<Record<string, string>> };

let fanMade: { of: unknown; value: FanMade } | null = null;

/** The publishers the build lists fan-made pictures of, what those pictures weigh and the fan-made campaigns it packs with their publishers: the same object for one file list. */
export function fanMadeOf(): FanMade {
  if (fanMade?.of !== session.files) {
    const ids = session.files.publishers;
    const origins: Record<string, string> = {};
    for (const id of session.files.fanMadeCampaigns) {
      const publisher = session.files.campaignOrigin(id);
      if (publisher !== null) origins[id] = publisher;
    }
    const bytes = ids.reduce((sum, id) => sum + session.files.publisherBytes(id), 0);
    fanMade = { of: session.files, value: { ids, bytes, origins } };
  }
  return fanMade.value;
}

export function sizeOfKeys(keys: readonly string[]): number {
  return bytesOf(keys, session.files.sizeOf);
}

/** The keys of `keys` on the device. */
export function heldOf(keys: readonly string[]): string[] {
  const held = heldKeys();
  return keys.filter((key) => held.has(key));
}

// A screen may ask before the controller has started (its effect runs in the commit that opens the databases, ahead of the root's): the work waits for the settings and the cache, then runs.
function afterReady(work: () => void): void {
  if (session.ready) work();
  else early.push(work);
}

async function fetchKeys(keys: readonly string[], front: boolean): Promise<void> {
  const missing = missingOf(permitted(keys), heldKeys()).filter((key) => session.files.urlOf(key) != null);
  if (missing.length === 0 || !session.runner) return;
  const room = roomFor(bytesOf(missing, session.files.sizeOf, USUAL_PICTURE), await estimate());
  if (!room.fits) {
    state().setRuntime({ noRoom: { needed: room.needed, free: room.free } });
    return;
  }
  if (state().noRoom) state().setRuntime({ noRoom: null });
  session.runner.add(missing.flatMap((key) => (session.files.urlOf(key) ? [{ key, url: session.files.urlOf(key) ?? "" }] : [])), front);
  tell();
}

const automatic = (): boolean => state().prefs.mode !== "ask";

/** The pictures a screen is about to show or the table's hand and play area hold (queue.canvaskit.ts): fetched at once when the player has not asked for none. */
export function requestFromScreens(jobs: readonly { code: string; first?: boolean | undefined }[]): void {
  afterReady(() => {
    if (!automatic()) return;
    const front = jobs.filter((job) => job.first).map((job) => job.code);
    const back = jobs.filter((job) => !job.first).map((job) => job.code);
    void fetchKeys(front.filter(session.files.has), true);
    void fetchKeys(back.filter(session.files.has), false);
  });
}

/** A briefing opened: that scenario's pictures first, the next scenario of its box after. */
export function requestScenario(scenarioId: string): void {
  afterReady(() => {
    if (!automatic()) return;
    const next = nextScenario(scenarioId);
    const campaignId = campaignOfBriefing(scenarioId);
    if (campaignId) state().update({ entries: withScenarios(state().prefs.entries, campaignId, next ? [scenarioId, next] : [scenarioId]) });
    void fetchKeys(keysOfCodes(scenarioPictureCodes(scenarioId), session.files.has), true);
    if (next) void fetchKeys(keysOfCodes(scenarioPictureCodes(next), session.files.has), false);
  });
}

/** A campaign chosen: its first scenarios. */
export function requestCampaignStart(campaignId: string, scenarioIds: readonly string[]): void {
  afterReady(() => {
    if (!automatic()) return;
    const first = scenarioIds.slice(0, 2);
    state().update({ entries: withScenarios(state().prefs.entries, campaignId, first) });
    void fetchKeys(keysOfCodes(campaignPictureCodes(campaignId, first), session.files.has), true);
  });
}

/** A deck saved: its heroes' and cards' pictures. */
export function requestDeck(deckId: string, codes: readonly string[]): void {
  afterReady(() => {
    if (!automatic()) return;
    const entry: Entry = { id: deckGroup(deckId), on: true, codes: [...new Set(codes)] };
    state().update({ entries: withEntry(state().prefs.entries, entry) });
    void fetchKeys(entryKeys(entry), false);
  });
}

/** A deck deleted: its group goes, and its pictures stay until a Remove (another group may use them). */
export function forgetDeck(deckId: string): void {
  if (!session.started) return;
  const id = deckGroup(deckId);
  if (state().prefs.entries.some((entry) => entry.id === id)) state().update({ entries: withoutEntry(state().prefs.entries, id) });
}

function resumeEntries(): void {
  if (state().prefs.mode === "everything") {
    void fetchKeys(everythingKeys(), false);
    return;
  }
  for (const entry of state().prefs.entries) if (entry.on) void fetchKeys(entryKeys(entry), false);
}

/** The player starts a group's download, whole: a campaign, a deck, the music or the rules booklets. */
export function startGroup(id: string): void {
  if (!session.started) return;
  const current = state().prefs.entries.find((entry) => entry.id === id);
  const entry: Entry = groupKind(id) === "campaign" ? { id, on: true } : { id, on: true, ...(current?.codes ? { codes: current.codes } : {}) };
  state().update({ entries: withEntry(state().prefs.entries, entry) });
  void fetchKeys(entryKeys(entry), false);
}

/** The player stops a group's download: what is kept stays, and what other groups still want goes on. */
export function stopGroup(id: string): void {
  if (!session.started || !session.runner) return;
  const current = state().prefs.entries.find((entry) => entry.id === id);
  if (current) state().update({ entries: withEntry(state().prefs.entries, { ...current, on: false }) });
  // A deck with no entry is gone; any other group is kept as stopped, so the page says Paused and what it holds is its own.
  else if (groupKind(id) !== null && groupKind(id) !== "deck") state().update({ entries: withEntry(state().prefs.entries, { id, on: false }) });
  session.runner.cancel(new Set(keysOfGroup(id)));
  resumeEntries();
  tell();
}

function keysOfGroup(id: string): string[] {
  const entry = state().prefs.entries.find((each) => each.id === id);
  return entryKeys(entry ?? { id });
}

/** The mode: Download everything starts at once; leaving it stops what only it wanted. */
export function setMode(mode: Mode): void {
  if (!session.started) return;
  const before = state().prefs.mode;
  state().update({ mode, asked: true });
  if (mode === "everything") void fetchKeys(everythingKeys(), false);
  else if (before === "everything" && session.runner) {
    session.runner.cancel(new Set(everythingKeys()));
    resumeEntries();
    tell();
  }
}

// What the setting or the Collection no longer allows leaves the line; what it allows now is asked for again (a picture already on the device stays).
function reconcile(): void {
  if (!session.started) return;
  if (session.runner) session.runner.cancel(new Set(session.files.pictureKeys.filter((key) => !permitted([key]).length)));
  if (state().prefs.mode === "everything") void fetchKeys(everythingKeys(), false);
  else resumeEntries();
  tell();
}

/** Which pictures download: Official, Both or Fan-made (which.ts). Narrowing leaves the queue's fan-made line; widening asks for what is now allowed. Pictures on the device stay. */
export function setWhich(which: Which): void {
  if (!session.started) return;
  state().update({ which });
  reconcile();
}

/** The publishers whose sets are on in the Collection. The Collection screen feeds this once it keeps fan-made packs; until then none is on, so no fan-made picture downloads. */
export function setFanMadeOn(on: ReadonlySet<string>): void {
  state().setRuntime({ fanMadeOn: on });
  reconcile();
}

function storeOf(cache: Cache): CacheStore {
  return { has: async (url) => (await cache.match(url)) !== undefined, put: (url, response) => cache.put(url, response), delete: (url) => cache.delete(url) };
}

/** Starts the controller once, when the databases are open (settings/store.canvaskit.ts, bindTableSettings: the root layout starts no downloads on the web). */
export function startPictures<TRun>(user: Db<TRun>): void {
  if (session.started || typeof window === "undefined" || typeof document === "undefined") return;
  session.started = true;
  bindPicturePrefs(user, (message) => console.warn(message));
  setOnline(navigator.onLine);
  session.files = buildFiles(getPacked(), resolveAsset, null, location.origin);
  session.runner = createRunner({
    fetch: (url) => fetch(url),
    cache: async () => {
      const cache = await openFiles();
      if (!cache) throw new Error("The file cache is not available");
      return storeOf(cache);
    },
    wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    ready: () => isOnline() && document.visibilityState !== "hidden",
    landed: (key) => {
      markHeld([key]);
      tell();
    },
    failed: () => tell(),
    settled: tell,
    noRoom: () => {
      state().setRuntime({ noRoom: { needed: 0, free: 0 } });
      tell();
    },
  });
  listenToPage();
  void (async () => {
    await loadList();
    await loadHeld();
    session.ready = true;
    const replay = early;
    early = [];
    for (const work of replay) work();
    resumeEntries();
    void askPersist();
  })();
}

/** The campaigns a Pictures page may list. */
export function campaignsToList(): readonly string[] {
  return campaignIds();
}
