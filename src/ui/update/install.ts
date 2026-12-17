// The app's own update, as the sheets and Settings read it (docs/architecture.md, Updates for installed apps): what the installer of this platform found, how far
// it has come, and the state the pure rules (state.ts) make of that. The installers are src/screens/update/installer.ts (a phone: expo-updates over the air),
// installer.canvaskit.ts (the web app's service worker, and the desktop app's update folder). A module store, so the table's menu in src/play and the screens read one answer.
import { createStore } from "zustand/vanilla";

import type { FoundUpdate } from "./state";

/** Where an update stands: not asked, asking, downloading, found and waiting for the player's tap (the phone downloads it on the tap; the web and the desktop have it downloaded already), none found, or refused by the source or the network. */
export type InstallPhase = "idle" | "checking" | "downloading" | "ready" | "none" | "failed";

export type InstallState = {
  phase: InstallPhase;
  /** The update found, or null. */
  update: FoundUpdate | null;
  /** Whether the installer asked its source at least once this run. */
  asked: boolean;
  /** Whether this build can take an update in the app at all (a service worker, a runtime the update server serves, the desktop's update folder). */
  inApp: boolean;
  /** When the source last answered, in ms. Not saved: the daily check's own time is `user.db`'s (src/screens/update/check.ts). */
  answeredAt: number | null;
  /** The version the update brings, when its manifest says (the desktop's does). */
  version: string | null;
  /** How much of the download is in, 0 to 1, when the source says (the desktop's does; expo-updates and the browser do not). Null draws the bar without a length. */
  progress: number | null;
};

export const START_INSTALL: InstallState = { phase: "idle", update: null, asked: false, inApp: false, answeredAt: null, version: null, progress: null };

export const installStore = createStore<InstallState>()(() => START_INSTALL);

/** What an installer does for the app. `check` asks the source and downloads what it finds; `apply` writes the saves, installs the download and restarts the app. */
export type Installer = {
  /** Whether this build takes updates in the app: a phone build with a configured update server, the web app, the desktop app. */
  available: () => boolean;
  check: () => Promise<void>;
  /** `resume` is the online place (`/online/<code>`) the app opens at after the restart, or null. */
  apply: (resume: string | null) => Promise<void>;
};

/** A change of the store's fields, in one call. */
export function setInstall(change: Partial<InstallState>): void {
  installStore.setState(change);
}
