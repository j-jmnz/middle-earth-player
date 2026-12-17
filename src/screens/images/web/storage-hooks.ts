// What the web app's Storage page reads of the download queue (docs/design-system.md, Pictures on this device): every row's counts and what the device holds by kind, as one string snapshot
// that changes only when a count does (rows.ts), so a landed picture that moves no number renders nothing; and the one number Settings' first page says under Storage.
import { useCallback, useMemo, useSyncExternalStore } from "react";

import { useWords } from "../../../ui/words";
import { subscribeLanguages } from "./language";
import { counted, heldBytes, storageLine } from "./count";
import { subscribeVersion } from "./here";
import { usePicturePrefs } from "./hooks";
import { decodeCounted, NOTHING_COUNTED, type Counted } from "../storage/rows";
import { picturesStore } from "./state";

// The counts read the file list (session.files), which is replaced once, when the build's list of sizes loads: the store's `listed` says so. The held keys announce only a file that arrives
// or leaves, which a device that holds nothing never does, and the language pictures are held by their own queue (images/language/session.ts), so the hooks listen to all three; a store change that moves no count gives the same snapshot and renders nothing.
function subscribeCounts(listener: () => void): () => void {
  const offVersion = subscribeVersion(listener);
  const offStore = picturesStore.subscribe(listener);
  const offLanguages = subscribeLanguages(listener);
  return () => {
    offVersion();
    offStore();
    offLanguages();
  };
}

/** The rows of the Storage page (every campaign, the decks when a deck is kept, the music, the rules booklets) and what the device holds by kind. */
export function useCounted(campaigns: readonly string[]): Counted {
  const prefs = usePicturePrefs();
  const read = useCallback(() => counted(campaigns, prefs.entries), [campaigns, prefs.entries]);
  const text = useSyncExternalStore(subscribeCounts, read, () => NOTHING_COUNTED);
  return useMemo(() => decodeCounted(text), [text]);
}

// The bytes on the device once the sizes are known, else -1.
const readHeldBytes = (): number => (picturesStore.getState().listed ? heldBytes() : -1);

/** The line under Storage on Settings' first page ("412 MB on this device", "Nothing downloaded"), or empty until the sizes are known. One number, worked out once for each change (count.ts). */
export function useStorageLine(): string {
  const bytes = useSyncExternalStore(subscribeCounts, readHeldBytes, () => -1);
  const w = useWords();
  return bytes < 0 ? "" : storageLine(bytes, w);
}
