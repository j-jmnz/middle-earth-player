// Every word of the app's own update (docs/design-system.md, Updates for installed apps): the sheet a table opens when it needs a newer version, the lines of the table and of the
// public list, and Settings' Updates page. Plain strings and pure functions, so a test reads each one.
import type { InstallState } from "../../ui/update/install";
import { wordsNow, type Words } from "../../ui/words";

/** The sheet's body for the platform the app runs on: a web page is loaded again, an installed app opens again. */
export const neededBody = (web: boolean, w: Words = wordsNow()): string => (web ? w.updNeededBodyWeb : w.updNeededBody);

/** The line under the sheet's body: what the update is doing now. */
export function neededNote(phase: InstallState["phase"], web: boolean, w: Words = wordsNow()): string | null {
  switch (phase) {
    case "checking":
      return w.updNeededAsking;
    case "downloading":
      return web ? w.updNeededDownloadingWeb : w.updNeededDownloading;
    case "ready":
      return web ? w.updNeededReadyWeb : w.updNeededReady;
    case "failed":
      return w.updNeededFailed;
    case "none":
      return w.updNeededNone;
    default:
      return null;
  }
}

/** The sheet's primary button: Update and join, or Try again after a failure. */
export const neededAction = (phase: InstallState["phase"], w: Words = wordsNow()): string => (phase === "failed" ? w.updNeededRetry : w.updNeededAction);

/** "today", "yesterday" or "N days ago": how long since the source answered. */
export function checkedWhen(at: number, now: number, w: Words = wordsNow()): string {
  const days = Math.floor(Math.max(0, now - at) / 86_400_000);
  return w.updCheckedWhen({ days });
}

/** The line under the version in Settings. */
export function installLine(state: Pick<InstallState, "phase" | "inApp" | "answeredAt">, now: number, w: Words = wordsNow()): string {
  if (!state.inApp) return w.updUpdatesNoInstall;
  switch (state.phase) {
    case "checking":
      return w.updLookingForUpdate;
    case "downloading":
      return w.updDownloadingUpdate;
    case "ready":
      return w.updReadyToInstall;
    case "failed":
      return w.updServerSilent;
    case "none":
    case "idle":
      return state.answeredAt === null ? w.updNotChecked : w.updUpToDate({ when: checkedWhen(state.answeredAt, now, w) });
  }
}
