// What the web app's picture queue fetches, keeps and may delete (docs/architecture.md, Web app). Pure: the controller
// (controller.ts) hands in what the page knows, so every rule here is a function of its arguments and plan.test.ts runs it. A picture is named by its key in the scan map: a card's code,
// `<code>.B` for its side B and `<code>.scene` for its scene.
import { wordsNow, type Words } from "../../../ui/words";

/** The picture keys a card code has in the map, in the order the screens want them: the card, its side B, its scene. */
export function keysOfCode(code: string, has: (key: string) => boolean): string[] {
  return [code, `${code}.B`, `${code}.scene`].filter(has);
}

/** The keys of many codes, each once, in the order the codes come. */
export function keysOfCodes(codes: Iterable<string>, has: (key: string) => boolean): string[] {
  const keys = new Set<string>();
  for (const code of codes) for (const key of keysOfCode(code, has)) keys.add(key);
  return [...keys];
}

type ScenarioCards = { cards: readonly { code: string; back?: string | undefined }[]; stages: readonly string[]; campaignCard?: string | undefined; nightmare?: { cards: readonly { code: string }[]; questCards?: readonly string[] | undefined } | undefined };

/** The card codes a scenario deals or shows: its quest stages, its campaign card, its encounter cards (and their backs) and its Nightmare deck's. */
export function scenarioCodes(scenario: ScenarioCards): string[] {
  const codes = new Set<string>(scenario.stages);
  if (scenario.campaignCard) codes.add(scenario.campaignCard);
  for (const card of scenario.cards) {
    codes.add(card.code);
    if (card.back) codes.add(card.back);
  }
  for (const card of scenario.nightmare?.cards ?? []) codes.add(card.code);
  for (const code of scenario.nightmare?.questCards ?? []) codes.add(code);
  return [...codes];
}

/** The id of a campaign's group and of a deck's. */
export const campaignGroup = (campaignId: string): string => `campaign:${campaignId}`;
export const deckGroup = (deckId: string): string => `deck:${deckId}`;
/** The two groups of large files that are not card pictures: the music loops, and the rules booklets with the files a booklet reads. Each id is also its kind in the build's list of files (files.ts). */
export const MUSIC_GROUP = "music";
export const BOOKLETS_GROUP = "booklets";

export type GroupKind = "campaign" | "deck" | "music" | "booklets";

export function groupKind(id: string): GroupKind | null {
  if (id.startsWith("campaign:")) return "campaign";
  if (id.startsWith("deck:")) return "deck";
  if (id === MUSIC_GROUP || id === BOOKLETS_GROUP) return id;
  return null;
}

export function groupName(id: string): string {
  return id.slice(id.indexOf(":") + 1);
}

/** The keys not yet on the device. */
export function missingOf(keys: readonly string[], held: ReadonlySet<string>): string[] {
  return keys.filter((key) => !held.has(key));
}

/** The bytes of the keys; a key the list does not size counts as `unknown`. */
export function bytesOf(keys: readonly string[], sizeOf: (key: string) => number | null, unknown = 0): number {
  let total = 0;
  for (const key of keys) total += sizeOf(key) ?? unknown;
  return total;
}

/** What a download leaves free beyond its own size, so the saves and the rest of the origin's storage keep room. */
export const ROOM_MARGIN = 64 * 1024 * 1024;

export type Room = { fits: true } | { fits: false; needed: number; free: number };

export function roomFor(needed: number, estimate: { usage?: number | undefined; quota?: number | undefined } | null): Room {
  // A browser that cannot say is trusted: a write that fails stops the queue (runner.ts).
  if (!estimate || estimate.quota == null) return { fits: true };
  const free = Math.max(0, estimate.quota - (estimate.usage ?? 0));
  return needed + ROOM_MARGIN <= free ? { fits: true } : { fits: false, needed, free };
}

/** The keys a Remove of one group may delete: the group's own that no other kept group holds. */
export function removableKeys(group: readonly string[], others: readonly (readonly string[])[]): string[] {
  const used = new Set<string>();
  for (const other of others) for (const key of other) used.add(key);
  return group.filter((key) => !used.has(key));
}

export type Progress = { total: number; held: number; percent: number };

export function progressOf(keys: readonly string[], held: ReadonlySet<string>): Progress {
  let have = 0;
  for (const key of keys) if (held.has(key)) have += 1;
  return { total: keys.length, held: have, percent: keys.length === 0 ? 100 : Math.floor((have * 100) / keys.length) };
}

/** Where a campaign's group stands: no kept group, a kept group still wanted, or one the player stopped. */
export type Keep = "none" | "kept" | "stopped";

/**
 * The line a campaign shows where the player is (the hub, the setup screen): empty while nothing of it was asked for. The pictures a campaign shares with another one on the device are not
 * a download of this one, so only a kept group, or a running download, shows a share.
 */
export function statusWords(progress: Progress, running: boolean, noRoom: boolean, keep: Keep, w: Words = wordsNow()): string {
  if (progress.total > 0 && progress.held === progress.total) return w.stateReady;
  if (noRoom) return w.tileNoRoom;
  if (running) return w.tilePictures({ percent: progress.percent });
  if (keep === "none" || progress.held === 0) return "";
  return keep === "stopped" ? w.tilePicturesStopped({ percent: progress.percent }) : w.tilePictures({ percent: progress.percent });
}

/**
 * The line a campaign's setup screen shows under its Pictures heading, so it never repeats the heading: "Ready offline" when all of it is here, "First scenarios ready offline" when what the queue
 * asked for (the scenarios of a briefing or a chosen campaign) is here and the rest is not, "Not downloaded yet." while nothing of it was asked for, else its share on the device; a download
 * that is wanted while the page is offline says it waits for the network.
 */
export function setupWords(progress: Progress, askedReady: boolean, running: boolean, online: boolean, keep: Keep, w: Words = wordsNow()): string {
  if (progress.total > 0 && progress.held === progress.total) return w.stateReady;
  if (askedReady) return w.setupPicturesFirstReady;
  if (keep === "none" && progress.held === 0) return w.setupPicturesNotYet;
  const share = w.setupPicturesShare({ percent: progress.percent });
  const wanted = running || keep === "kept";
  if (wanted && !online) return w.setupPicturesWaits({ share });
  return keep === "stopped" ? w.setupPicturesShareStopped({ percent: progress.percent }) : share;
}

/** The briefing's line when there is no network: how many of the scenario's cards have a picture that is not on the device, so that many are drawn as their text. Empty when all are here. */
export function offlineBriefingLine(codes: readonly string[], has: (key: string) => boolean, held: ReadonlySet<string>): string {
  const absent = codes.filter((code) => has(code) && !held.has(code)).length;
  if (absent === 0) return "";
  return `You're offline. ${absent} ${absent === 1 ? "card" : "cards"} will show as text.`;
}

/**
 * A size as a player reads it: megabytes under a gigabyte, else gigabytes with one decimal. A render passes the table it reads (`w`), so a language change reaches the line; an event leaves it out and
 * speaks the table of the moment.
 */
export function sizeWords(bytes: number, w: Words = wordsNow()): string {
  const mb = bytes / (1024 * 1024);
  if (mb < 1) return w.sizeUnder;
  if (mb < 1000) return w.sizeMb({ megabytes: Math.round(mb) });
  return w.sizeGb({ gigabytes: (mb / 1024).toFixed(1).replace(".", w.decimalSeparator) });
}
