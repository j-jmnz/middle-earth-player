// What the account server says about an online save, checked as it is read (accounts/store-saves.ts, SaveFacts). An answer is never trusted: a field of the wrong kind makes the whole
// answer unreadable, and the caller treats it as a failed call.
export type OlderFacts = { changedAt: number; size: number; client: string; appVersion: string; uploadedAt: number; expiresAt: number };

export type SaveFacts = {
  revision: string;
  /** The time of the last change on the device that made the file (ms since 1970, that device's clock). */
  changedAt: number;
  size: number;
  client: string;
  appVersion: string;
  uploadedAt: number;
  /** The file a replacement displaced, while the server keeps it. */
  previous: OlderFacts | null;
};

export type Provider = "google" | "discord";
export const PROVIDERS: readonly Provider[] = ["google", "discord"];

export const isProvider = (value: unknown): value is Provider => value === "google" || value === "discord";

export function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

const count = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;
const text = (value: unknown): value is string => typeof value === "string" && value.length > 0 && value.length <= 200;

function parseOlder(value: unknown): OlderFacts | null {
  const row = asRecord(value);
  if (!row) return null;
  const { changedAt, size, client, appVersion, uploadedAt, expiresAt } = row;
  if (!count(changedAt) || !count(size) || !text(client) || !text(appVersion) || !count(uploadedAt) || !count(expiresAt)) return null;
  return { changedAt, size, client, appVersion, uploadedAt, expiresAt };
}

/** The facts of an online save, or null for a value that is not one. */
export function parseFacts(value: unknown): SaveFacts | null {
  const row = asRecord(value);
  if (!row) return null;
  const { revision, changedAt, size, client, appVersion, uploadedAt, previous } = row;
  if (!text(revision) || !count(changedAt) || !count(size) || !text(client) || !text(appVersion) || !count(uploadedAt)) return null;
  if (previous !== null && previous !== undefined && !parseOlder(previous)) return null;
  return { revision, changedAt, size, client, appVersion, uploadedAt, previous: previous ? parseOlder(previous) : null };
}

/** `{ save: facts | null }` as `GET /save` and `POST /account/join` answer it: the facts, null for no online save, or undefined for an answer that is not that shape. */
export function parseSaveField(body: unknown): SaveFacts | null | undefined {
  const row = asRecord(body);
  if (!row || !("save" in row)) return undefined;
  if (row["save"] === null) return null;
  return parseFacts(row["save"]) ?? undefined;
}

/** The providers of an account: a list of known providers with no repeat, or null. */
export function parseProviders(value: unknown): Provider[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > PROVIDERS.length) return null;
  const list: Provider[] = [];
  for (const item of value) {
    if (!isProvider(item) || list.includes(item)) return null;
    list.push(item);
  }
  return list;
}

/** The rows of `POST /feats`' answer: `{ feats: [{ id, earnedAt }] }`, or null when any row is not one (so a broken answer changes nothing). */
export function parseFeatRows(body: unknown): { id: string; earnedAt: number }[] | null {
  const list = asRecord(body)?.["feats"];
  if (!Array.isArray(list) || list.length > 1000) return null;
  const rows: { id: string; earnedAt: number }[] = [];
  for (const item of list as unknown[]) {
    const row = asRecord(item);
    if (!row || !text(row["id"]) || !count(row["earnedAt"])) return null;
    rows.push({ id: row["id"], earnedAt: row["earnedAt"] });
  }
  return rows;
}
