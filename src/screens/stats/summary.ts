// The line under the Statistics category on Settings' first page (settings/home.tsx): the count signal and the games, as they are set now. Null for any other category and where the stats server is not live, so the row
// keeps the catalog's line.
import { useStore } from "zustand";

import type { CategoryId } from "../../play/chrome/settings-catalog";
import { statsStore } from "./record";
import { signInStore } from "./signed-in";
import { statsSummary } from "./words";

/** The Statistics row's own line, from the device's record; "" until the record is read. */
export function useStatsLine(): string {
  const loaded = useStore(statsStore, (state) => state.loaded);
  const signal = useStore(statsStore, (state) => state.record.signal);
  const reports = useStore(statsStore, (state) => state.record.reports);
  const signedIn = useStore(signInStore, (state) => state.signedIn);
  return loaded ? statsSummary({ ...statsStore.getState().record, signal, reports }, signedIn) : "";
}

/** The Statistics row's line where it has one; another category's row keeps the catalog's. */
export const statsDetail = (id: CategoryId, line: string): string | null => (id === "statistics" && line !== "" ? line : null);
