// The Pauses panel is one of the table's reading panels (src/play/chrome/reading.ts), and the table view holds which one is open. The S key, the top bar's Pauses
// button and the table menu's row speak to the panel's store instead (src/ui/pauses/panel-store.ts): this keeps the two the same. The side that changed is the one
// followed, and the store's request when both did; when neither did (a table that mounts with the store left open) the reading is the truth. One effect decides, so
// the two never chase each other.
import { useEffect, useRef } from "react";
import { useStore } from "zustand";

import type { Reading } from "../../play/chrome/reading";
import { stopsPanel } from "../../ui/pauses/panel-store";

type Pair = { wanted: boolean; open: boolean };

/** What to write so the store (`wanted`) and the reading (`open`) agree: the reading from the store, the store from the reading, or nothing. */
export function bridgeStep(was: Pair, now: Pair): "reading" | "store" | null {
  if (now.wanted === now.open) return null;
  return now.wanted !== was.wanted ? "reading" : "store";
}

export function usePausesBridge(open: boolean, setReading: (next: Reading | null) => void): void {
  const wanted = useStore(stopsPanel, (state) => state.open);
  const seen = useRef<Pair>({ wanted, open });
  useEffect(() => {
    const step = bridgeStep(seen.current, { wanted, open });
    seen.current = { wanted, open };
    if (step === "reading") setReading(wanted ? { kind: "pauses" } : null);
    else if (step === "store") stopsPanel.getState().set(open);
  }, [wanted, open, setReading]);
  // A panel left open does not open again over the next table.
  useEffect(() => () => stopsPanel.getState().set(false), []);
}
