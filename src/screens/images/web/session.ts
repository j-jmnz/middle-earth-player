// The web app's picture session (docs/architecture.md, Web app): what the controller (controller.ts), the Remove path (remove.ts) and the window listeners (window.ts) share: the file map, the
// runner, whether the controller has started and the cache's size, with the one way to read the large-file cache and the keys a kept entry covers. State of the page's one session, so it is a
// module value like the settings store; a test that needs another builds its own through `startPictures`.
import { Asset } from "expo-asset";

import { FILES_CACHE } from "../../../ui/web/offline-cache";
import { buildFiles, type Files } from "./files";
import { campaignPictureCodes } from "./codes";
import { campaignGroup, groupKind, groupName, keysOfCodes } from "./plan";
import type { Runner } from "./runner";
import { picturesStore, type Entry } from "./state";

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

const wholeCampaigns = new Map<string, string[]>();

/** The keys of a whole campaign, kept or not: what the hub's tile and the Pictures page count. Worked out once for each campaign. */
export function campaignKeys(campaignId: string): string[] {
  const kept = wholeCampaigns.get(campaignId);
  if (kept) return kept;
  const keys = entryKeys({ id: campaignGroup(campaignId) });
  // Before the controller has started the map is not read yet and every campaign would be empty.
  if (session.started) wholeCampaigns.set(campaignId, keys);
  return keys;
}

let everything: { of: Files; keys: string[] } | null = null;

/** Every picture key and every extra file key: what "Download everything" fetches. The same array until the file list loads. */
export function everythingKeys(): string[] {
  if (everything?.of !== session.files) everything = { of: session.files, keys: [...session.files.pictureKeys, ...session.files.extra.map((file) => file.key)] };
  return everything.keys;
}
