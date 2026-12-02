// The web app's picture controller (docs/architecture.md, Web app; docs/plans/pwa-iphone-ipad.md, Pictures without a search): the one place that knows what the page keeps in the large-file cache,
// what the queue fetches next, and what a Remove may delete. `startPictures` runs once when the databases open (images/queue.canvaskit.ts). The groups of pictures are the kept entries of the settings
// (state.ts): a campaign, a deck; "everything" is the mode. The cache itself is the progress, so a launch works out what each group still lacks and goes on, and a release that changes a picture
// (a new file name) makes it missing again. Every network request goes through `fetch`, which the service worker answers and keeps (runner.ts).
import { Asset } from "expo-asset";

// Loads the web variant of the scan map, which hands the whole map to ./packed.ts: a route chunk that first imports the map may load after the app has started.
import "../scan-map";
import { FILES_CACHE, OFFLINE_LIST_FILE } from "../../../ui/web/offline-cache";
import { campaignIds } from "../../data/campaign-data";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { campaignOfBriefing, campaignPictureCodes, nextScenario, scenarioPictureCodes } from "./codes";
import { buildFiles, parseOfflineList, type Files } from "./files";
import { heldKeys, isHeld, isOnline, markDropped, markFailed, markHeld, setOnline } from "./here";
import { getPacked } from "./packed";
import { bytesOf, campaignGroup, deckGroup, groupKind, groupName, keysOfCodes, missingOf, removableKeys, roomFor } from "./plan";
import { bindPicturePrefs } from "./prefs-store";
import { createRunner, type CacheStore, type Runner } from "./runner";
import { picturesStore, withEntry, withoutEntry, withScenarios, type Entry, type Mode } from "./state";

type Db<TRun> = BaseSQLiteDatabase<"sync", TRun>;

/** A picture's size where the list gives none (a card scan packed at 1200 px is about this many bytes). */
const USUAL_PICTURE = 250 * 1024;
/** How long an estimate of the storage is trusted (ms): the screens ask for room often, the answer changes slowly. */
const ESTIMATE_MS = 5000;

let files: Files = buildFiles({}, () => null, null, "");
let runner: Runner | null = null;
let started = false;
let ready = false;
// Requests that came before the cache was read: replayed once it was, so a picture already kept is not fetched again.
let early: (() => void)[] = [];
let estimated: { at: number; value: { usage?: number | undefined; quota?: number | undefined } | null } | null = null;

const state = () => picturesStore.getState();

function resolveAsset(moduleId: number | { uri: string }): string | null {
  return typeof moduleId === "number" ? Asset.fromModule(moduleId).uri : moduleId.uri;
}

async function openFiles(): Promise<Cache | null> {
  try {
    return typeof caches === "undefined" ? null : await caches.open(FILES_CACHE);
  } catch {
    return null;
  }
}

async function estimate(): Promise<{ usage?: number | undefined; quota?: number | undefined } | null> {
  if (estimated && Date.now() - estimated.at < ESTIMATE_MS) return estimated.value;
  let value: { usage?: number | undefined; quota?: number | undefined } | null = null;
  try {
    value = (await navigator.storage?.estimate?.()) ?? null;
  } catch {
    value = null;
  }
  estimated = { at: Date.now(), value };
  return value;
}

function tell(): void {
  const busy = (runner?.load() ?? 0) > 0;
  if (state().busy !== busy) state().setRuntime({ busy });
}

async function loadList(): Promise<void> {
  let list = null;
  try {
    const response = await fetch(`/${OFFLINE_LIST_FILE}`);
    list = response.ok ? parseOfflineList(await response.json()) : null;
  } catch {
    list = null;
  }
  files = buildFiles(getPacked(), resolveAsset, list, location.origin);
  state().setRuntime({ listed: list !== null });
}

async function loadHeld(): Promise<void> {
  const cache = await openFiles();
  if (!cache) return;
  const keys: string[] = [];
  for (const request of await cache.keys()) {
    const key = files.keyOfUrl(request.url);
    if (key) keys.push(key);
  }
  markHeld(keys);
}

/** The keys a kept entry covers. A whole campaign has every scenario's; a deck has its cards'. */
export function entryKeys(entry: Pick<Entry, "id" | "scenarios" | "codes">): string[] {
  const kind = groupKind(entry.id);
  if (kind === "campaign") return keysOfCodes(campaignPictureCodes(groupName(entry.id), entry.scenarios), files.has);
  if (kind === "deck") return keysOfCodes(entry.codes ?? [], files.has);
  return [];
}

const wholeCampaigns = new Map<string, string[]>();

/** The keys of a whole campaign, kept or not: what the hub's tile and the Pictures page count. Worked out once for each campaign. */
export function campaignKeys(campaignId: string): string[] {
  const kept = wholeCampaigns.get(campaignId);
  if (kept) return kept;
  const keys = entryKeys({ id: campaignGroup(campaignId) });
  // Before the controller has started the map is not read yet and every campaign would be empty.
  if (started) wholeCampaigns.set(campaignId, keys);
  return keys;
}

let everything: { of: Files; keys: string[] } | null = null;

/** Every picture key and every extra file key: what "Download everything" fetches. The same array until the file list loads. */
export function everythingKeys(): string[] {
  if (everything?.of !== files) everything = { of: files, keys: [...files.pictureKeys, ...files.extra.map((file) => file.key)] };
  return everything.keys;
}

export const sizeOfKey = (key: string): number | null => files.sizeOf(key);
export const hasPicture = (key: string): boolean => files.has(key);

export function countHeld(keys: readonly string[]): number {
  let have = 0;
  const held = heldKeys();
  for (const key of keys) if (held.has(key)) have += 1;
  return have;
}

export function sizeOfKeys(keys: readonly string[]): number {
  return bytesOf(keys, files.sizeOf);
}

/** The bytes of the kept files: pictures, booklets and music the cache holds. */
export function heldBytes(): number {
  return sizeOfKeys([...heldKeys()]);
}

// A screen may ask before the controller has started (its effect runs in the commit that opens the databases, ahead of the root's): the work waits for the settings and the cache, then runs.
function afterReady(work: () => void): void {
  if (ready) work();
  else early.push(work);
}

async function fetchKeys(keys: readonly string[], front: boolean): Promise<void> {
  const missing = missingOf(keys, heldKeys()).filter((key) => files.urlOf(key) != null);
  if (missing.length === 0 || !runner) return;
  const room = roomFor(bytesOf(missing, files.sizeOf, USUAL_PICTURE), await estimate());
  if (!room.fits) {
    state().setRuntime({ noRoom: { needed: room.needed, free: room.free } });
    return;
  }
  if (state().noRoom) state().setRuntime({ noRoom: null });
  runner.add(missing.flatMap((key) => (files.urlOf(key) ? [{ key, url: files.urlOf(key) ?? "" }] : [])), front);
  tell();
}

const automatic = (): boolean => state().prefs.mode !== "ask";

/** The pictures a screen is about to show or the table's hand and play area hold (queue.canvaskit.ts): fetched at once when the player has not asked for none. */
export function requestFromScreens(jobs: readonly { code: string; first?: boolean | undefined }[]): void {
  afterReady(() => {
    if (!automatic()) return;
    const front = jobs.filter((job) => job.first).map((job) => job.code);
    const back = jobs.filter((job) => !job.first).map((job) => job.code);
    void fetchKeys(front.filter(files.has), true);
    void fetchKeys(back.filter(files.has), false);
  });
}

/** A briefing opened: that scenario's pictures first, the next scenario of its box after. */
export function requestScenario(scenarioId: string): void {
  afterReady(() => {
    if (!automatic()) return;
    const next = nextScenario(scenarioId);
    const campaignId = campaignOfBriefing(scenarioId);
    if (campaignId) state().update({ entries: withScenarios(state().prefs.entries, campaignId, next ? [scenarioId, next] : [scenarioId]) });
    void fetchKeys(keysOfCodes(scenarioPictureCodes(scenarioId), files.has), true);
    if (next) void fetchKeys(keysOfCodes(scenarioPictureCodes(next), files.has), false);
  });
}

/** A campaign chosen: its first scenarios. */
export function requestCampaignStart(campaignId: string, scenarioIds: readonly string[]): void {
  afterReady(() => {
    if (!automatic()) return;
    const first = scenarioIds.slice(0, 2);
    state().update({ entries: withScenarios(state().prefs.entries, campaignId, first) });
    void fetchKeys(keysOfCodes(campaignPictureCodes(campaignId, first), files.has), true);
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
  if (!started) return;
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

/** The player starts a campaign's (or a deck's) download, whole. */
export function startGroup(id: string): void {
  if (!started) return;
  const current = state().prefs.entries.find((entry) => entry.id === id);
  const entry: Entry = groupKind(id) === "campaign" ? { id, on: true } : { id, on: true, ...(current?.codes ? { codes: current.codes } : {}) };
  state().update({ entries: withEntry(state().prefs.entries, entry) });
  void fetchKeys(entryKeys(entry), false);
}

/** The player stops a group's download: what is kept stays, and what other groups still want goes on. */
export function stopGroup(id: string): void {
  if (!started || !runner) return;
  const current = state().prefs.entries.find((entry) => entry.id === id);
  if (current) state().update({ entries: withEntry(state().prefs.entries, { ...current, on: false }) });
  else if (groupKind(id) === "campaign") state().update({ entries: withEntry(state().prefs.entries, { id, on: false }) });
  runner.cancel(new Set(campaignKeysOf(id)));
  resumeEntries();
  tell();
}

function campaignKeysOf(id: string): string[] {
  const entry = state().prefs.entries.find((each) => each.id === id);
  return entryKeys(entry ?? { id });
}

async function deleteKeys(keys: readonly string[]): Promise<void> {
  const cache = await openFiles();
  if (!cache) return;
  const dropped: string[] = [];
  for (const key of keys) {
    const url = files.urlOf(key);
    if (url && (await cache.delete(url))) dropped.push(key);
  }
  markDropped(dropped);
  estimated = null;
  if (state().noRoom) state().setRuntime({ noRoom: null });
}

/** Remove: the group's pictures no other kept group uses are deleted, the group goes, and no save and no deck is touched (the settings row is the only data written). */
export async function removeGroup(id: string): Promise<void> {
  if (!started) return;
  const others = state().prefs.entries.filter((entry) => entry.id !== id).map(entryKeys);
  // A campaign's Remove covers the whole campaign, whatever part of it the queue asked for; a deck's covers its cards.
  const whole = groupKind(id) === "campaign" ? campaignKeys(groupName(id)) : entryKeys(state().prefs.entries.find((entry) => entry.id === id) ?? { id });
  const doomed = removableKeys(whole, others).filter((key) => isHeld(key));
  runner?.cancel(new Set(whole));
  state().update({ entries: withoutEntry(state().prefs.entries, id), ...(state().prefs.mode === "everything" ? { mode: "play" as Mode } : {}) });
  await deleteKeys(doomed);
  tell();
}

/** Remove all: every file the page kept, pictures, booklets and music. The saves, the decks and the settings stay. */
export async function removeEverything(): Promise<void> {
  if (!started) return;
  runner?.cancel(new Set(everythingKeys()));
  state().update({ entries: [], mode: state().prefs.mode === "everything" ? "play" : state().prefs.mode });
  await deleteKeys([...heldKeys()]);
  tell();
}

/** The mode: Download everything starts at once; leaving it stops what only it wanted. */
export function setMode(mode: Mode): void {
  if (!started) return;
  const before = state().prefs.mode;
  state().update({ mode, asked: true });
  if (mode === "everything") void fetchKeys(everythingKeys(), false);
  else if (before === "everything" && runner) {
    runner.cancel(new Set(everythingKeys()));
    resumeEntries();
    tell();
  }
}

/** Asks the browser to keep the origin's storage: pictures the player fetched are not dropped to make room. One call for the whole app (the saves are in the same origin). */
async function askPersist(): Promise<void> {
  try {
    await navigator.storage?.persist?.();
  } catch {
    // A browser that refuses keeps its own rules; the queue still checks the room before it downloads.
  }
}

function listen(): void {
  const resume = () => runner?.resume();
  window.addEventListener("online", () => {
    setOnline(true);
    resume();
  });
  window.addEventListener("offline", () => setOnline(false));
  document.addEventListener("visibilitychange", resume);
  // A picture the page could not load (the network dropped between the check and the request) is drawn as its text until the network returns or the file lands.
  window.addEventListener(
    "error",
    (event) => {
      const target = event.target;
      if (!(target instanceof HTMLImageElement)) return;
      const key = files.keyOfUrl(target.currentSrc || target.src);
      if (key) markFailed(key);
    },
    true,
  );
}

function storeOf(cache: Cache): CacheStore {
  return { has: async (url) => (await cache.match(url)) !== undefined, put: (url, response) => cache.put(url, response) };
}

/** Starts the controller once, when the databases are open (settings/store.canvaskit.ts, bindTableSettings: the root layout starts no downloads on the web). */
export function startPictures<TRun>(user: Db<TRun>): void {
  if (started || typeof window === "undefined" || typeof document === "undefined") return;
  started = true;
  bindPicturePrefs(user, (message) => console.warn(message));
  setOnline(navigator.onLine);
  files = buildFiles(getPacked(), resolveAsset, null, location.origin);
  runner = createRunner({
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
  listen();
  void (async () => {
    await loadList();
    await loadHeld();
    ready = true;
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
