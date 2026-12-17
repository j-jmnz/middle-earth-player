// The phone's installer (docs/architecture.md, Updates for installed apps): expo-updates over the air. The build asks its update server only when app.config.js was given one
// (`Updates.isEnabled`); without it `available` is false and the app says a new install is the way. The rules are ota-run.ts's; this binds expo-updates to them, and
// writes the saves and the place to return to before the restart. src/screens/update/installer.canvaskit.ts is the web app's and the desktop's.
import { checkForUpdateAsync, fetchUpdateAsync, isEnabled, reloadAsync } from "expo-updates";
import { AppState } from "react-native";

import type { Installer } from "../../ui/update/install";
import { tableSettings } from "../../ui/table-settings";
import { flushRuns } from "../data/pending-runs";
import type { AppDatabases } from "../data/open-databases";
import { applyOta, checkOta, startOta, type OtaHost } from "./ota-run";
import { rememberReturn } from "./resume";

const host: OtaHost = {
  enabled: isEnabled,
  check: async () => {
    const result = await checkForUpdateAsync();
    return result.isAvailable ? { available: true, manifest: result.manifest } : { available: false };
  },
  fetch: async () => {
    const result = await fetchUpdateAsync();
    return result.isNew ? { isNew: true, manifest: result.manifest } : { isNew: false };
  },
  reload: () => reloadAsync(),
};

// The database the place to return to is written in, set by startInstaller once the databases are open.
type UserDb = AppDatabases["user"];
let user: UserDb | null = null;
// How long after the databases open the launch check waits, so it never competes with the first screen.
export const LAUNCH_CHECK_DELAY_MS = 4000;

export const installer: Installer = {
  available: () => host.enabled,
  check: () => checkOta(host, Date.now),
  apply: async (resume) => {
    await applyOta(host, () => {
      // The queued runs go to storage; every accepted intent was written when it was accepted (.claude/rules/code-standards.md, Saving).
      flushRuns();
      if (resume !== null && user !== null) rememberReturn(user, resume, Date.now());
    });
  },
};

/** Starts the installer: the store learns whether this build takes updates, and a launch check runs while Check for updates is on. Returns the stop. */
export function startInstaller(userDb: UserDb): () => void {
  user = userDb;
  startOta(host);
  if (!host.enabled) return () => undefined;
  const launch = setTimeout(() => {
    if (tableSettings.getState().settings.checkUpdates) void installer.check();
  }, LAUNCH_CHECK_DELAY_MS);
  // A check when the setting is turned on.
  const unsetting = tableSettings.subscribe((state, previous) => {
    if (state.settings.checkUpdates && !previous.settings.checkUpdates) void installer.check();
  });
  // A check only asks; the download and the restart are the player's tap (`apply`). A long-open app asks again when it returns to the front after a day.
  let last = Date.now();
  const subscription = AppState.addEventListener("change", (state) => {
    if (state !== "active" || Date.now() - last < 24 * 60 * 60 * 1000) return;
    last = Date.now();
    if (tableSettings.getState().settings.checkUpdates) void installer.check();
  });
  return () => {
    clearTimeout(launch);
    unsetting();
    subscription.remove();
    user = null;
  };
}
