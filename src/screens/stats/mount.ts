// Where the statistics module starts (docs/architecture.md, Statistics), the one file the app's root imports from it (scripts/checks/stats-contained.test.ts). With the stats server not live, or in a development build,
// it adds no listener, no timer and no request and touches no record. Otherwise it reads the device's record, and a few seconds after the app opens sends the count signal if one is due and flushes the waiting game
// reports; the same flush runs each time the app leaves the foreground (after the queued runs are written), and the sign-in is read again each time the app comes back. Turning the games switch on queues the finished
// games the device holds; turning it off, or signing in, drops the waiting ones. Every timer and listener is removed by the stop it returns.
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { AppState, Platform } from "react-native";

import { checksFor } from "../../ui/update/offer";
import { flushRuns } from "../data/pending-runs";
import { dropWaiting, queueHeldRuns, wantReports } from "../data/run-reports";
import { webAppBuild } from "../nav/webapp";
import { APP_VERSION } from "../update/offer";
import { devicePlace } from "./device-record";
import { statsLive } from "./host";
import { sha256 } from "./hash";
import { flushDue, flushReports } from "./queue";
import { bindRecord, changeRecord, statsStore, type RecordPlace, type StatsRecord } from "./record";
import { readSignedIn, refreshSignIn, signInStore } from "./signed-in";
import { sendSignal } from "./signal";
import { SIGNAL_DELAY_MS } from "./timing";

type UserDb<TRun> = BaseSQLiteDatabase<"sync", TRun>;

export type StatsMountOptions = {
  /** A seam for the tests: whether the stats server is live (host.ts). The app passes nothing. */
  live?: boolean;
  /** The running app's version; a development build's 0.0.0 starts nothing. */
  version?: string;
  place?: RecordPlace;
  /** Whether a session of the account server is stored. */
  signedIn?: () => Promise<boolean>;
  /** Calls `listener` with each app state ("active", "background", ...); returns the unsubscribe. AppState by default. */
  onState?: (listener: (state: string) => void) => () => void;
  delayMs?: number;
  now?: () => number;
  client?: "phone" | "web" | "desktop";
  send?: { signal?: Parameters<typeof sendSignal>[0]["send"]; report?: Parameters<typeof flushReports>[1]["send"] };
};

function appState(listener: (state: string) => void): () => void {
  const subscription = AppState.addEventListener("change", listener);
  return () => subscription.remove();
}

const clientKind = (): "phone" | "web" | "desktop" => (Platform.OS !== "web" ? "phone" : webAppBuild() ? "web" : "desktop");

/** Starts the module; returns the stop. Safe to start again. */
export function startStats<TRun>(user: UserDb<TRun>, options: StatsMountOptions = {}): () => void {
  const version = options.version ?? APP_VERSION;
  if (!statsLive(options.live) || !checksFor(version)) return () => undefined;
  const now = options.now ?? Date.now;
  const signedIn = options.signedIn ?? (() => readSignedIn(now()));
  let stopped = false;
  let running = false;
  let lastFlush: number | null = null;

  // Whether a run written now is queued: reports on and no session stored.
  const want = (): void => wantReports(statsStore.getState().record.reports && signInStore.getState().known && !signInStore.getState().signedIn);
  const record = (): StatsRecord => statsStore.getState().record;

  const flush = async (): Promise<void> => {
    if (!flushDue(lastFlush, now())) return;
    lastFlush = now();
    await flushReports(user, { record, signedIn: () => refreshSignIn(signedIn), now, sha256, ...(options.send?.report ? { send: options.send.report } : {}) });
  };

  const turn = async (leaving: boolean): Promise<void> => {
    if (stopped || running) return;
    running = true;
    try {
      // The queued runs are written first, so the game that just ended is a row of the queue before it is sent.
      if (leaving) flushRuns();
      await refreshSignIn(signedIn);
      want();
      if (!leaving) await sendSignal({ record, signedIn: () => Promise.resolve(signInStore.getState().signedIn), keep: (lastDay) => void changeRecord({ lastDay }), now, client: options.client ?? clientKind(), version, ...(options.send?.signal ? { send: options.send.signal } : {}) });
      await flush();
    } finally {
      running = false;
    }
  };

  // The games switch: on queues the games the device holds (once the sign-in is known), off drops the waiting reports.
  let reportsOn = false;
  const applyReports = async (): Promise<void> => {
    if (!reportsOn) {
      dropWaiting(user);
      return;
    }
    const signed = await refreshSignIn(signedIn);
    if (stopped || !statsStore.getState().record.reports) return;
    want();
    if (!signed) queueHeldRuns(user);
  };
  const unwatch = statsStore.subscribe((state) => {
    if (!state.loaded) return;
    want();
    if (state.record.reports === reportsOn) return;
    reportsOn = state.record.reports;
    void applyReports();
  });
  const unwatchSignIn = signInStore.subscribe(want);

  let timer: ReturnType<typeof setTimeout> | null = null;
  void bindRecord(options.place ?? devicePlace).then((loaded) => {
    if (stopped) return;
    reportsOn = loaded.reports;
    // The sign-in is read at once, so the sheet can decide; the signal and the reports wait for the delay.
    void refreshSignIn(signedIn);
    timer = setTimeout(() => void turn(false), options.delayMs ?? SIGNAL_DELAY_MS);
  });
  const unlisten = (options.onState ?? appState)((state) => {
    if (state === "active") void refreshSignIn(signedIn);
    else if (state === "background" || state === "inactive") void turn(true);
  });
  return () => {
    stopped = true;
    if (timer !== null) clearTimeout(timer);
    unlisten();
    unwatch();
    unwatchSignIn();
    wantReports(false);
  };
}
