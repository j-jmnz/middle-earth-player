// The cards a share sheet has drawn, kept by draw key while the sheet is shown so a choice the player goes back to is not drawn twice, and released together when the sheet is hidden or
// closed (the files removed, the object URLs revoked). A draw still running when it is released removes its file as soon as it has written it; each file has a name of its own
// (picture-file.ts), so that removal never reaches a file a later draw wrote.
import type { PictureFile } from "./picture-file";

export type DrawCache = {
  /** The draw kept for `key`, or the one `make` starts. */
  get: (key: string, make: () => Promise<PictureFile>) => Promise<PictureFile>;
  /** Drops a draw that failed, so the next ask starts it again. */
  forget: (key: string) => void;
  /** Releases every draw and empties the cache. */
  releaseAll: () => void;
};

export function createDrawCache(): DrawCache {
  const kept = new Map<string, Promise<PictureFile>>();
  return {
    get(key, make) {
      const held = kept.get(key) ?? make();
      kept.set(key, held);
      return held;
    },
    forget: (key) => {
      kept.delete(key);
    },
    releaseAll() {
      for (const pending of kept.values()) {
        pending.then(
          (file) => file.remove(),
          () => undefined,
        );
      }
      kept.clear();
    },
  };
}
