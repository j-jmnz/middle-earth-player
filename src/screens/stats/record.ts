// What the device remembers about statistics, outside user.db so no backup file carries one device's choice to another (docs/architecture.md, Statistics; the account's record is the model, account/stored.ts):
// the count signal's switch, the games' switch, whether the sheet was shown, whether the games question was answered, and the last UTC day a count signal went (the week, the month and whether one ever went
// are worked out from it, signal.ts). No identifier is in it. Pure: device-record.ts and device-record.native.ts keep it.
import { createStore } from "zustand/vanilla";

export type StatsRecord = {
  /** The count signal: once a day the app says it is in use. On until the player turns it off. */
  signal: boolean;
  /** The finished games a signed-out player shares. Off until the player says yes. */
  reports: boolean;
  /** The first-open sheet was shown, and so answered (any answer, or closed). */
  shown: boolean;
  /** The question about the games was answered (or the sheet was closed on it). */
  gamesAnswered: boolean;
  /** The UTC day (`YYYY-MM-DD`) of the last count signal the server accepted; null when none went. */
  lastDay: string | null;
};

export const EMPTY_RECORD: StatsRecord = { signal: true, reports: false, shown: false, gamesAnswered: false, lastDay: null };

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A stored record, defaulted where a field is missing or of the wrong kind. */
export function parseRecord(raw: string | null): StatsRecord {
  if (raw === null) return EMPTY_RECORD;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return EMPTY_RECORD;
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) return EMPTY_RECORD;
  const row = value as Record<string, unknown>;
  const lastDay = row["lastDay"];
  return {
    signal: row["signal"] !== false,
    reports: row["reports"] === true,
    shown: row["shown"] === true,
    gamesAnswered: row["gamesAnswered"] === true,
    lastDay: typeof lastDay === "string" && DAY.test(lastDay) ? lastDay : null,
  };
}

export const serializeRecord = (record: StatsRecord): string => JSON.stringify(record);

/** A place that keeps one string. */
export type RecordPlace = { get(): Promise<string | null>; set(value: string): Promise<void> };

export type RecordState = { loaded: boolean; record: StatsRecord };

/** The record as the screens read it: a module value like the pictures answer (images/official/prefs.ts). `loaded` is false until the stored record is read. */
export const statsStore = createStore<RecordState>()(() => ({ loaded: false, record: EMPTY_RECORD }));

let place: RecordPlace | null = null;
let chain: Promise<void> = Promise.resolve();

/** Reads the stored record into the store and keeps the place for later changes. */
export async function bindRecord(next: RecordPlace): Promise<StatsRecord> {
  place = next;
  const raw = await next.get().catch(() => null);
  const record = parseRecord(raw);
  statsStore.setState({ loaded: true, record });
  return record;
}

/** Changes the named fields: in the store at once, then in the place, one write after another. A write that fails leaves the choice in force for this launch. */
export function changeRecord(change: Partial<StatsRecord>): StatsRecord {
  const record = { ...statsStore.getState().record, ...change };
  statsStore.setState({ record });
  const kept = place;
  if (kept) chain = chain.then(() => kept.set(serializeRecord(record))).catch(() => undefined);
  return record;
}

/** Resolves when every write started so far is done (the tests). */
export const recordWritten = (): Promise<void> => chain;
