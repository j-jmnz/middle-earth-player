// Where the automatic upload starts (src/screens/account/auto.ts), the one file outside the Saves pages that the app's root imports from this module
// (scripts/checks/account-contained.test.ts). It costs nothing at launch: it adds one listener or one timer, and the account module, the stored record and the network are touched only when
// that fires. The phone and the desktop app run the upload when the app leaves the foreground (the queued runs are written first); the web app has no reliable leave event for a long
// request, so there it runs once a few seconds after the app opens, and the Saves page runs it when it opens (settings/online-save/run.ts, enterPage).
import type { ExpoSQLiteDatabase } from "drizzle-orm/expo-sqlite";
import { AppState } from "react-native";

import { flushRuns } from "../data/pending-runs";
import { webAppBuild } from "../nav/webapp";
import { accountLive } from "./host";

/** How long after the databases open the web app's upload waits, so it never competes with the first screen. */
export const WEB_UPLOAD_DELAY_MS = 5000;

/** What the trigger runs; the app's is `uploadNow`, and a test gives its own. */
export type AutoRun = () => Promise<unknown>;

/** The upload, with the account module loaded only now. */
async function uploadNow(user: ExpoSQLiteDatabase): Promise<void> {
  const [{ autoUpload }, { deviceIo }] = await Promise.all([import("./auto"), import("./device-io")]);
  await autoUpload(user, deviceIo());
}

export type AutoMountOptions = {
  /** Calls `listener` with each app state ("active", "background", ...); returns the unsubscribe. AppState by default. */
  onState?: (listener: (state: string) => void) => () => void;
  run?: AutoRun;
  isWebApp?: boolean;
  delayMs?: number;
  /** A seam for the tests: whether the account server is live (host.ts). The app passes nothing. */
  live?: boolean;
};

function appState(listener: (state: string) => void): () => void {
  const subscription = AppState.addEventListener("change", listener);
  return () => subscription.remove();
}

/** Starts the trigger; returns the stop, which removes the listener or the timer. Safe to start again. One upload runs at a time. While the account server is not live it adds no listener and no timer. */
export function startAutoUpload(user: ExpoSQLiteDatabase, options: AutoMountOptions = {}): () => void {
  if (!accountLive(options.live)) return () => undefined;
  const run = options.run ?? (() => uploadNow(user));
  let running = false;
  const once = (): void => {
    if (running) return;
    running = true;
    void run().then(
      () => void (running = false),
      () => void (running = false),
    );
  };
  if (options.isWebApp ?? webAppBuild()) {
    const timer = setTimeout(once, options.delayMs ?? WEB_UPLOAD_DELAY_MS);
    return () => clearTimeout(timer);
  }
  return (options.onState ?? appState)((state) => {
    if (state !== "background") return;
    flushRuns();
    once();
  });
}
