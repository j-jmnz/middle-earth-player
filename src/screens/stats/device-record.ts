// The web app's and the desktop app's place for the statistics record (record.ts): the origin's localStorage, outside user.db and so outside every backup. The phone's is device-record.native.ts. The same name is exported by both.
import type { RecordPlace } from "./record";

const KEY = "middle-earth-player.stats";

function safely<T>(run: () => T, otherwise: T): T {
  try {
    return run();
  } catch {
    return otherwise;
  }
}

/** The part of `Storage` the place uses, so a test passes a plain object. */
export type StorageLike = { getItem(key: string): string | null; setItem(key: string, value: string): void };

/** The record kept in `storage` under `key` (the statistics record's own key unless a file keeps another document, totals-place.ts). A storage that throws (a browser that blocks it) reads as empty and keeps nothing: the choices hold for this launch only. */
export function storagePlace(storage: () => StorageLike | null, key: string = KEY): RecordPlace {
  return {
    get: async () => safely(() => storage()?.getItem(key) ?? null, null),
    set: async (value) => {
      safely(() => storage()?.setItem(key, value), undefined);
    },
  };
}

export const devicePlace: RecordPlace = storagePlace(() => (typeof localStorage === "undefined" ? null : localStorage));
