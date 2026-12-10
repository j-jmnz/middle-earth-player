// The web app's and the desktop app's place for the account record (stored.ts): the origin's localStorage, outside user.db and so outside every backup. The phone's is
// token-store.native.ts, in the system's secure storage. The same name is exported by both.
import { storeOver, type TokenStore } from "./stored";

const KEY = "middle-earth-player.account";

/** The part of `Storage` the store uses, so a test passes a plain object. */
export type StorageLike = { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void };

/** The record kept in `storage`. A storage that throws (a browser that blocks it) reads as empty and keeps nothing, so the player stays signed out. */
export function storageTokenStore(storage: () => StorageLike | null): TokenStore {
  return storeOver({
    get: async () => safely(() => storage()?.getItem(KEY) ?? null, null),
    set: async (value) => {
      const place = safely(storage, null);
      if (!place || !safely(() => (place.setItem(KEY, value), true), false)) throw new Error("This browser does not keep the sign-in");
    },
    remove: async () => safely(() => storage()?.removeItem(KEY), undefined),
  });
}

function safely<T>(run: () => T, otherwise: T): T {
  try {
    return run();
  } catch {
    return otherwise;
  }
}

export const deviceTokenStore: TokenStore = storageTokenStore(() => (typeof localStorage === "undefined" ? null : localStorage));
