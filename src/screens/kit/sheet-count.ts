// How many sheets (SheetModal) are open, so a sheet that must never stand over another (the statistics sheet over the first-launch pictures question, docs/architecture.md, Statistics) can wait until none is.
import { useEffect } from "react";
import { createStore } from "zustand/vanilla";

export const openSheets = createStore<{ count: number }>()(() => ({ count: 0 }));

/** Counts this sheet while `visible`. */
export function useCountedSheet(visible: boolean): void {
  useEffect(() => {
    if (!visible) return;
    openSheets.setState((state) => ({ count: state.count + 1 }));
    return () => openSheets.setState((state) => ({ count: state.count - 1 }));
  }, [visible]);
}
