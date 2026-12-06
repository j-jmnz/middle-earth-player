// Who waits while the canvas shows the revealed cards in turn (docs/design-system-table.md, Motion, Reveal; motion/reveal.ts): the last
// move's line and the Quest advance screen. The store marks an intent that revealed cards (store.ts, `revealing`) and the canvas clears the
// mark (card-motion.native.tsx). Under reduced motion nothing is shown large, and the reader table mounts no canvas, so neither waits.
import { useEffect } from "react";
import { useStore } from "zustand";

import { useMotionScale } from "../../ui/motion-run.ts";
import { useReaderMode } from "../../ui/screen-reader.ts";
import type { TableStore } from "../store/store.ts";
import { revealHolds } from "./reveal.ts";

/** Whether the last move's line and the Quest advance screen wait now. */
export function useRevealHold(store: TableStore): boolean {
  const revealing = useStore(store, (state) => state.revealing);
  return revealHolds(revealing, useMotionScale(), useReaderMode());
}

/** Clears the mark as soon as it is set: no canvas shows the cards. Mount it only in the reader table, beside the spotlight's (spotlight/reader-gate.ts). */
export function useReaderRevealEnd(store: TableStore): void {
  const revealing = useStore(store, (state) => state.revealing);
  useEffect(() => {
    if (revealing) store.getState().setRevealing(false);
  }, [revealing, store]);
}
