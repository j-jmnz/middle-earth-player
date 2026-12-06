// The web app's picture session (docs/architecture.md, Web app): what the controller (controller.ts), the Remove path (remove.ts) and the window listeners (window.ts) share: the file map, the
// runner, whether the controller has started and the cache's size, with the one way to read the large-file cache and the keys a kept entry covers. State of the page's one session, so it is a
// module value like the settings store; a test that needs another builds its own through `startPictures`.
import { Asset } from "expo-asset";

import { FILES_CACHE } from "../../../ui/web/offline-cache";
import { buildFiles, type Files } from "./files";
import { campaignPictureCodes } from "./codes";
import { campaignGroup, groupKind, groupName, keysOfCodes } from "./plan";
import type { Runner } from "./runner";
import { picturesStore, type Entry, type PicturePrefs, type Which } from "./state";
import { permittedKeys, whichOf, type Allow } from "./which";

type Estimate = { usage?: number | undefined; quota?: number | undefined } | null;

export const session: {
  files: Files;
  runner: Runner | null;
  started: boolean;
  /** The cache was read and the requests that came before it were replayed. */
  ready: boolean;
  estimated: { at: number; value: Estimate } | null;
} = { files: buildFiles({}, () => null, null, ""), runner: null, started: false, ready: false, estimated: null };

/** How long an estimate of the storage is trusted (ms): the screens ask for room often, the answer changes slowly. */
const ESTIMATE_MS = 5000;

export const state = () => picturesStore.getState();

export function resolveAsset(moduleId: number | { uri: string }): string | null {
  return typeof moduleId === "number" ? Asset.fromModule(moduleId).uri : moduleId.uri;
}

export async function openFiles(): Promise<Cache | null> {
  try {
    return typeof caches === "undefined" ? null : await caches.open(FILES_CACHE);
  } catch {
    return null;
  }
}

export async function estimate(): Promise<Estimate> {
  if (session.estimated && Date.now() - session.estimated.at < ESTIMATE_MS) return session.estimated.value;
  let value: Estimate = null;
  try {
    value = (await navigator.storage?.estimate?.()) ?? null;
  } catch {
    value = null;
  }
  session.estimated = { at: Date.now(), value };
  return value;
}

/** Tells the settings whether the queue is working. */
export function tell(): void {
  const busy = (session.runner?.load() ?? 0) > 0;
  if (state().busy !== busy) state().setRuntime({ busy });
}

let byKind: { of: Files; music: string[]; booklets: string[] } | null = null;

/** The keys of the build's music loops, or of its rules booklets and the files a booklet reads. None until the file list loads. The same array for one file list. */
export function fileKeys(kind: "music" | "booklets"): string[] {
  if (byKind?.of !== session.files) {
    const of = session.files;
    byKind = { of, music: of.extra.filter((file) => file.kind === "music").map((file) => file.key), booklets: of.extra.filter((file) => file.kind === "booklets").map((file) => file.key) };
  }
  return byKind[kind];
}

/** The keys a kept entry covers. A whole campaign has every scenario's; a deck has its cards'; the music and the booklets have every file of their kind. */
export function entryKeys(entry: Pick<Entry, "id" | "scenarios" | "codes">): string[] {
  const kind = groupKind(entry.id);
  if (kind === "campaign") return keysOfCodes(campaignPictureCodes(groupName(entry.id), entry.scenarios), session.files.has);
  if (kind === "deck") return keysOfCodes(entry.codes ?? [], session.files.has);
  return kind === null ? [] : fileKeys(kind);
}

/** The keys of the group `id` as the settings keep it: its entry's, or the whole group's where no entry is kept. */
export function groupKeys(id: string): string[] {
  return entryKeys(state().prefs.entries.find((entry) => entry.id === id) ?? { id });
}

let wholeCampaigns: { of: Files; keys: Map<string, string[]> } | null = null;

/** The keys of a whole campaign, kept or not: what the hub's tile and the Pictures page count. Worked out once for each campaign and each file list (a fan-made campaign's keys come with the list). */
export function campaignKeys(campaignId: string): string[] {
  if (wholeCampaigns?.of !== session.files) wholeCampaigns = { of: session.files, keys: new Map() };
  const kept = wholeCampaigns.keys.get(campaignId);
  if (kept) return kept;
  const keys = entryKeys({ id: campaignGroup(campaignId) });
  // Before the controller has started the map is not read yet and every campaign would be empty.
  if (session.started) wholeCampaigns.keys.set(campaignId, keys);
  return keys;
}

let everyPublisher: { of: Files; set: ReadonlySet<string> } | null = null;

/**
 * The fan-made publishers whose sets count as on. The Collection keeps no switch yet, so every publisher the build lists counts as on; plan section 4 of docs/plans/fan-made-content.md replaces this
 * with the save's field (`setFanMadeOn`, controller.ts, sets it). The same set for one file list.
 */
export function publishersOn(): ReadonlySet<string> {
  const set = state().fanMadeOn;
  if (set) return set;
  if (everyPublisher?.of !== session.files) everyPublisher = { of: session.files, set: new Set(session.files.publishers) };
  return everyPublisher.set;
}

/** Which pictures the queue follows: the saved setting, or Official while the build lists no fan-made picture (which.ts, `whichOf`). */
export function whichNow(): Which {
  return whichOf(state().prefs.which, session.files.publishers.length > 0);
}

let shared: { of: Files; on: ReadonlySet<string>; entries: PicturePrefs["entries"]; keys: ReadonlySet<string> } | null = null;

/** The official keys a fan-made campaign that is on deals, and the keys of every kept deck: what the setting Fan-made still fetches. The same set until a file list, the Collection or the kept groups change. */
function sharedKeys(): ReadonlySet<string> {
  const entries = state().prefs.entries;
  if (shared?.of === session.files && shared.on === publishersOn() && shared.entries === entries) return shared.keys;
  const keys = new Set<string>();
  for (const entry of entries) if (groupKind(entry.id) === "deck") for (const key of entryKeys(entry)) keys.add(key);
  for (const id of session.files.fanMadeCampaigns) {
    const publisher = session.files.campaignOrigin(id);
    if (publisher !== null && publishersOn().has(publisher)) for (const key of campaignKeys(id)) if (session.files.originOf(key) === null) keys.add(key);
  }
  shared = { of: session.files, on: publishersOn(), entries, keys };
  return keys;
}

/** What the queue may fetch now (which.ts). */
export function allowNow(): Allow {
  const which = whichNow();
  return { which, originOf: session.files.originOf, on: publishersOn(), shared: which === "fan-made" ? sharedKeys() : new Set() };
}

/** The keys the setting and the Collection let the queue fetch. A build that lists no fan-made picture lets every key through, as the same array. */
export function permitted(keys: readonly string[]): readonly string[] {
  return session.files.publishers.length === 0 ? keys : permittedKeys(keys, allowNow());
}

let everything: { of: Files; which: string; on: ReadonlySet<string> | null; entries: PicturePrefs["entries"] | null; keys: string[] } | null = null;

/** Every picture key and every extra file key the setting allows: what "Download everything" fetches. The same array until the file list loads, or, in a build with fan-made pictures, until the setting, the Collection or the kept groups change. */
export function everythingKeys(): string[] {
  const fan = session.files.publishers.length > 0;
  const which = whichNow();
  const { entries } = state().prefs;
  const at = { which: fan ? which : "", on: fan ? publishersOn() : null, entries: fan && which === "fan-made" ? entries : null };
  if (everything?.of !== session.files || everything.which !== at.which || everything.on !== at.on || everything.entries !== at.entries) {
    const pictures = fan ? permittedKeys(session.files.pictureKeys, allowNow()) : session.files.pictureKeys;
    everything = { of: session.files, ...at, keys: [...pictures, ...session.files.extra.map((file) => file.key)] };
  }
  return everything.keys;
}
