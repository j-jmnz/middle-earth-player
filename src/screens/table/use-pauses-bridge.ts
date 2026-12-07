// The Pauses panel is one of the table's reading panels (src/play/chrome/reading.ts), and the table view holds which one is open. The S key, the top bar's Pauses
// button, the table menu's row and the web's key handler speak to the panel's store instead (src/ui/pauses/panel-store.ts): this keeps the two the same. A request in
// the store opens or closes the reading; any other change of the reading (the rail's tap, another panel, Back) is told to the store.
import { useEffect, useEffectEvent } from "react";
import { useStore } from "zustand";

import type { Reading } from "../../play/chrome/reading";
import { stopsPanel } from "../../ui/pauses/panel-store";

export function usePausesBridge(open: boolean, setReading: (next: Reading | null) => void): void {
  const wanted = useStore(stopsPanel, (state) => state.open);
  const follow = useEffectEvent(() => {
    if (wanted !== open) setReading(wanted ? { kind: "pauses" } : null);
  });
  useEffect(() => {
    follow();
  }, [wanted]);
  useEffect(() => {
    if (stopsPanel.getState().open !== open) stopsPanel.getState().set(open);
  }, [open]);
  // A panel left open does not open again over the next table.
  useEffect(() => () => stopsPanel.getState().set(false), []);
}
