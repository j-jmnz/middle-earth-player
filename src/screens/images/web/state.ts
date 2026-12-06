// The web app's picture settings and what the queue is doing (docs/architecture.md, Web app). The settings are one JSON row of user.db's `settings` table, key "pictures" (prefs-store.ts), read when
// the databases open and written when they change; nothing of it leaves the device. The runtime part (`busy`, `noRoom`, `listed`) is not stored: the cache itself is the progress, so a launch
// works out what is missing from the kept groups and goes on from there.
import { createStore } from "zustand/vanilla";

/** "play": the screens and the briefings queue what the player will see. "everything": every picture, the booklets and the music, now and after each release. "ask": nothing but what the player starts. */
export type Mode = "play" | "everything" | "ask";

/**
 * A kept group of files. A campaign's entry holds `scenarios` while only some of its scenarios were queued (a briefing opened), and none when the whole campaign was asked for; a deck's entry holds
 * the deck's card `codes`; the music's and the booklets' (ids "music" and "booklets") hold neither. `on` is false while its download is stopped: what it already holds stays.
 */
export type Entry = { id: string; on: boolean; scenarios?: readonly string[]; codes?: readonly string[] };

/** Which pictures download: the official ones, both kinds, or the fan-made ones (with the official cards a fan-made scenario or a kept deck uses). */
export type Which = "official" | "both" | "fan-made";

export type PicturePrefs = { mode: Mode; which: Which; asked: boolean; entries: readonly Entry[] };

export const DEFAULT_PICTURE_PREFS: PicturePrefs = { mode: "play", which: "official", asked: false, entries: [] };

const MODES: readonly Mode[] = ["play", "everything", "ask"];
export const WHICH: readonly Which[] = ["official", "both", "fan-made"];

const strings = (value: unknown): string[] | undefined => (Array.isArray(value) && value.every((item) => typeof item === "string") ? (value as string[]) : undefined);

function parseEntry(value: unknown): Entry | null {
  if (typeof value !== "object" || value === null) return null;
  const row = value as Record<string, unknown>;
  if (typeof row.id !== "string" || !/^((campaign|deck):.+|music|booklets)$/.test(row.id)) return null;
  const scenarios = strings(row.scenarios);
  const codes = strings(row.codes);
  return { id: row.id, on: row.on !== false, ...(scenarios ? { scenarios } : {}), ...(codes ? { codes } : {}) };
}

/** The stored value, defaulted where a key is missing or malformed. */
export function parsePicturePrefs(value: unknown): PicturePrefs {
  const row = typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
  const mode = MODES.find((each) => each === row.mode) ?? DEFAULT_PICTURE_PREFS.mode;
  const which = WHICH.find((each) => each === row.which) ?? DEFAULT_PICTURE_PREFS.which;
  const entries = Array.isArray(row.entries) ? row.entries.flatMap((entry) => parseEntry(entry) ?? []) : [];
  return { mode, which, asked: row.asked === true, entries };
}

/** The entries with `entry` added or replaced by id. */
export function withEntry(entries: readonly Entry[], entry: Entry): Entry[] {
  return entries.some((each) => each.id === entry.id) ? entries.map((each) => (each.id === entry.id ? entry : each)) : [...entries, entry];
}

export function withoutEntry(entries: readonly Entry[], id: string): Entry[] {
  return entries.filter((each) => each.id !== id);
}

/** A campaign's entry after more of its scenarios were queued: a whole-campaign entry stays whole. */
export function withScenarios(entries: readonly Entry[], campaignId: string, scenarioIds: readonly string[]): Entry[] {
  const id = `campaign:${campaignId}`;
  const current = entries.find((each) => each.id === id);
  if (current && current.scenarios === undefined) return [...entries];
  const scenarios = [...new Set([...(current?.scenarios ?? []), ...scenarioIds])];
  return withEntry(entries, { id, on: current?.on ?? true, scenarios });
}

export type PicturesState = {
  prefs: PicturePrefs;
  update: (change: Partial<PicturePrefs>) => void;
  hydrate: (prefs: PicturePrefs) => void;
  /** The queue has pictures waiting or in flight. */
  busy: boolean;
  /** A download that did not fit: what it needed and what was free, in bytes. */
  noRoom: { needed: number; free: number } | null;
  /** The list of file sizes is loaded (everything's size is known). */
  listed: boolean;
  /** The list of files was asked for and has answered or failed: the first-launch sheet waits for it, so it does not grow after it opens. */
  listDone: boolean;
  /** The settings are read: until then the first-launch question must not show. */
  loaded: boolean;
  /** The fan-made publishers whose sets are on in the Collection (which.ts); null until the Collection keeps the switch, which `session.ts` `publishersOn` reads as every listed publisher. `setFanMadeOn` (controller.ts) takes it. */
  fanMadeOn: ReadonlySet<string> | null;
  setRuntime: (change: Partial<Pick<PicturesState, "busy" | "noRoom" | "listed" | "listDone" | "loaded" | "fanMadeOn">>) => void;
};

export const picturesStore = createStore<PicturesState>()((set, get) => ({
  prefs: DEFAULT_PICTURE_PREFS,
  update: (change) => set({ prefs: { ...get().prefs, ...change } }),
  hydrate: (prefs) => set({ prefs }),
  busy: false,
  noRoom: null,
  listed: false,
  listDone: false,
  loaded: false,
  fanMadeOn: null,
  setRuntime: (change) => set(change),
}));
