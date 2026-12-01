// The small subscriptions the image store's and the picture components' web variants read (images/store.canvaskit.ts, picture.canvaskit.tsx): availability of one picture, and the table's epoch.
// Kept apart from hooks.ts, which reads the controller and the campaign data.
import { useCallback, useSyncExternalStore } from "react";

import { epoch, isHere, subscribeEpoch, subscribeKey } from "./here";

/** Whether the picture of this key can be shown now; the component renders again when that changes. */
export function useHere(key: string): boolean {
  const subscribe = useCallback((listener: () => void) => subscribeKey(key, listener), [key]);
  const read = useCallback(() => isHere(key), [key]);
  return useSyncExternalStore(subscribe, read, () => true);
}

/** The table's revision of the picture availability: moves when a picture it drew as text can be drawn, or the network changes. */
export function useHereEpoch(active: boolean): number {
  const read = useCallback(() => (active ? epoch() : 0), [active]);
  return useSyncExternalStore(subscribeEpoch, read, () => 0);
}
