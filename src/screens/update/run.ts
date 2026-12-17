// The player's tap on Update and join, Install and restart or Check now (docs/architecture.md, Updates for installed apps). Nothing else calls `apply`: an update is never installed
// during a game unless the player taps one of these. `resume` is the online place the app opens at after the restart (`/online/<code>`), or null.
import { installStore } from "../../ui/update/install";
import { installer } from "./installer";

/** Downloads the update when it is not downloaded yet, then installs it and restarts the app. The saves are written first (the installer's `apply`). */
export async function updateNow(resume: string | null): Promise<void> {
  if (installStore.getState().phase !== "ready") await installer.check();
  if (installStore.getState().phase === "ready") await installer.apply(resume);
}

/** Install and restart for an update that is ready: Settings' button. */
export async function installReady(resume: string | null): Promise<void> {
  await installer.apply(resume);
}

/** Settings' Check now: asks the update source and downloads what it finds. */
export async function checkInstallNow(): Promise<void> {
  await installer.check();
}
