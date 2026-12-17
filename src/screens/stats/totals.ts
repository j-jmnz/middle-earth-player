// The community totals on the device (docs/architecture.md, Statistics): the one place the app asks the stats server for `GET /totals`, and only when the player taps Compare with all players on the Profile. The answer
// is kept in memory for the session and on the device for a day (totals-place.ts), so the Feats screen shows how rare a feat is from what the profile fetched, with no request of its own. Reading the device's copy
// is not a request. With the stats server not live nothing here reads, asks or keeps anything.
import { useEffect } from "react";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

import type { Totals } from "../../../stats/totals-types.ts";
import { getTotals, type TotalsFetch } from "./api";
import { statsLive } from "./host";
import type { RecordPlace } from "./record";
import { readTotals } from "./totals-schema";
import { totalsPlace } from "./totals-place";

/** How long a copy of the totals is used before the next tap asks again. The server's job makes the document once a day. */
export const TOTALS_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export type TotalsState = {
  totals: Totals | null;
  /** When the copy was got, by the device's clock. */
  at: number | null;
  /** `loading` while a tap's request is out; `failed` after one that got nothing; otherwise `idle`. */
  status: "idle" | "loading" | "failed";
};

export const totalsStore = createStore<TotalsState>()(() => ({ totals: null, at: null, status: "idle" }));

/** The stored copy: `{ at, totals }` as text. */
export const serializeCopy = (totals: Totals, at: number): string => JSON.stringify({ at, totals });

/** The copy a stored text holds when it is a document of version 1 got less than a day before `now` (and not in the future); null otherwise. */
export function parseCopy(raw: string | null, now: number): { totals: Totals; at: number } | null {
  if (raw === null) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null) return null;
  const { at, totals } = value as Record<string, unknown>;
  if (typeof at !== "number" || !Number.isFinite(at) || at > now || now - at >= TOTALS_MAX_AGE_MS) return null;
  const document = readTotals(totals);
  return document ? { totals: document, at } : null;
}

export type TotalsOptions = {
  /** A seam for the tests: whether the stats server is live (host.ts). The app passes nothing. */
  live?: boolean;
  place?: RecordPlace;
  fetcher?: TotalsFetch;
  now?: () => number;
};

let deviceRead = false;
let inFlight: Promise<void> | null = null;

/** Forgets the session's copy (the tests). */
export function resetTotals(): void {
  deviceRead = false;
  inFlight = null;
  totalsStore.setState({ totals: null, at: null, status: "idle" });
}

const fresh = (at: number | null, now: number): boolean => at !== null && at <= now && now - at < TOTALS_MAX_AGE_MS;

/** Puts the device's copy in the store when it is fresh and the session has none. Asks nothing. Once per session. */
export async function readDeviceCopy(options: TotalsOptions = {}): Promise<void> {
  if (!statsLive(options.live) || deviceRead) return;
  deviceRead = true;
  const now = (options.now ?? Date.now)();
  const raw = await (options.place ?? totalsPlace).get().catch(() => null);
  const copy = parseCopy(raw, now);
  if (copy && !fresh(totalsStore.getState().at, now)) totalsStore.setState({ totals: copy.totals, at: copy.at });
}

/**
 * The tap on Compare with all players: the session's copy, else the device's, else `GET /totals`. A failed request leaves the store as it was and sets `failed`; a request already out is not repeated.
 */
export function loadTotals(options: TotalsOptions = {}): Promise<void> {
  if (!statsLive(options.live)) return Promise.resolve();
  if (inFlight) return inFlight;
  const now = options.now ?? Date.now;
  const run = async (): Promise<void> => {
    await readDeviceCopy(options);
    if (fresh(totalsStore.getState().at, now())) {
      totalsStore.setState({ status: "idle" });
      return;
    }
    totalsStore.setState({ status: "loading" });
    const totals = await getTotals(options.fetcher);
    if (totals === null) {
      totalsStore.setState({ status: "failed" });
      return;
    }
    const at = now();
    totalsStore.setState({ totals, at, status: "idle" });
    await (options.place ?? totalsPlace).set(serializeCopy(totals, at)).catch(() => undefined);
  };
  inFlight = run().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

/** Whether the app offers anything about the community totals (the stats server is live). */
export const totalsLive = (): boolean => statsLive();

/** The totals a screen reads: the session's or the device's copy (one of less than a day, when it was set), with the status of a tap's request. On mount it reads the device's copy; that is no request. */
export function useTotals(): { totals: Totals | null; status: TotalsState["status"] } {
  const totals = useStore(totalsStore, (state) => state.totals);
  const status = useStore(totalsStore, (state) => state.status);
  useEffect(() => {
    void readDeviceCopy();
  }, []);
  return { totals, status };
}
