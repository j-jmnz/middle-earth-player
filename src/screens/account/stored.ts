// What the device keeps about its account, outside user.db so no backup file holds it and a restore cannot change who is signed in (docs/architecture.md, Accounts).
// One record: the session token, the label the Saves page shows, the sync state (the revision of the online save the device last synced with, and the device's change marker at that
// sync, device-change.ts), the time of the last upload and the Upload automatically switch. Pure: token-store.ts and token-store.native.ts keep it.
import { asRecord, isProvider, parseProviders, type Provider } from "./facts";

export type Stored = {
  token: string | null;
  /** When the session ends (ms since 1970, the server's answer). */
  expiresAt: number | null;
  label: string | null;
  provider: Provider | null;
  providers: readonly Provider[];
  revision: string | null;
  marker: string | null;
  uploadedAt: number | null;
  /** When the feats last went to the account and came back (ms since 1970): the automatic upload's own interval for them. */
  featsAt: number | null;
  auto: boolean;
  /** Whether the player confirmed the first post to the Discord server on this account (the share sheet asks once). A new session asks again. */
  postsConfirmed: boolean;
};

export const EMPTY_STORED: Stored = { token: null, expiresAt: null, label: null, provider: null, providers: [], revision: null, marker: null, uploadedAt: null, featsAt: null, auto: false, postsConfirmed: false };

/** The device's account record: where the token and the sync state are kept. `merge` changes the named fields and returns the result. */
export type TokenStore = {
  read(): Promise<Stored>;
  merge(change: Partial<Stored>): Promise<Stored>;
  /** Forgets everything: the token, the label, the sync state and the switch. */
  clear(): Promise<void>;
};

const nonEmpty = (value: unknown): string | null => (typeof value === "string" && value.length > 0 ? value : null);
const time = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null);

/** A stored record, defaulted where a field is missing or of the wrong kind. */
export function parseStored(raw: string | null): Stored {
  if (raw === null) return EMPTY_STORED;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return EMPTY_STORED;
  }
  const row = asRecord(value);
  if (!row) return EMPTY_STORED;
  const provider = row["provider"];
  return {
    token: nonEmpty(row["token"]),
    expiresAt: time(row["expiresAt"]),
    label: nonEmpty(row["label"]),
    provider: isProvider(provider) ? provider : null,
    providers: parseProviders(row["providers"]) ?? [],
    revision: nonEmpty(row["revision"]),
    marker: nonEmpty(row["marker"]),
    uploadedAt: time(row["uploadedAt"]),
    featsAt: time(row["featsAt"]),
    auto: row["auto"] === true,
    postsConfirmed: row["postsConfirmed"] === true,
  };
}

export const serializeStored = (stored: Stored): string => JSON.stringify(stored);

/** A token store over a place that keeps one string: `get`, `set` and `remove` of it. */
export function storeOver(place: { get(): Promise<string | null>; set(value: string): Promise<void>; remove(): Promise<void> }): TokenStore {
  return {
    read: async () => parseStored(await place.get()),
    merge: async (change) => {
      const next = { ...parseStored(await place.get()), ...change };
      await place.set(serializeStored(next));
      return next;
    },
    clear: () => place.remove(),
  };
}

/** A mark that lives in the app's own storage, which an uninstall deletes (the phone's: a file in the app's document folder). */
export type InstallMark = { has(): Promise<boolean>; put(): Promise<void> };

/**
 * The place with a session guarded by the install: iOS keeps a Keychain item after the app is deleted, so a record found with no mark is the earlier install's and is dropped before it is read
 * (its token, its revision and its Upload automatically switch go, and the device reads as never synced). Writing a record puts the mark first, so a record always has one.
 */
export function guardedByInstall(place: { get(): Promise<string | null>; set(value: string): Promise<void>; remove(): Promise<void> }, mark: InstallMark): typeof place {
  return {
    get: async () => {
      const value = await place.get();
      if (value === null || (await mark.has())) return value;
      await place.remove();
      return null;
    },
    set: async (value) => {
      await mark.put();
      await place.set(value);
    },
    remove: () => place.remove(),
  };
}
