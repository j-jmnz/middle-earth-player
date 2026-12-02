// What the web app's screens read of the install state (docs/architecture.md, Web app): each hook subscribes to one narrow thing.
import { useStore } from "zustand";

import { installStore, type InstallPrompt } from "./install-store";
import { webPrefsStore } from "./prefs";

// The two sheets (the iOS steps, the Android notice) share one shape: a flag of this launch in the install store and an answer in the web app's row.
type Need = "steps" | "android";
type Answer = "installNotNow" | "androidNotNow";

// Still to be answered: the browser needs the sheet and the player has not answered it. Before the settings are read the answer is not known, so this is true then.
function usePending(need: Need, answer: Answer): boolean {
  const needed = useStore(installStore, (state) => state[need]);
  const answered = useStore(webPrefsStore, (state) => state.prefs[answer]);
  return needed && !answered;
}

// Pending, and the web app's settings are read, so an answer given before is known.
function useOpen(need: Need, answer: Answer): boolean {
  const pending = usePending(need, answer);
  const loaded = useStore(webPrefsStore, (state) => state.loaded);
  return pending && loaded;
}

/** The install steps are still to be answered: the browser needs them and the player has not said "Not now". They come before the pictures question, since a game played in the tab is lost. */
export function useStepsPending(): boolean {
  return usePending("steps", "installNotNow");
}

/** The steps' sheet is open: pending, and the web app's settings are read, so a "Not now" given before is known. */
export function useStepsOpen(): boolean {
  return useOpen("steps", "installNotNow");
}

/** The Android notice is still to be answered: the browser runs on Android and the player has not closed it. It comes before the pictures question, so a player who goes to the app is not asked to download pictures here first. */
export function useAndroidPending(): boolean {
  return usePending("android", "androidNotNow");
}

/** The notice's sheet is open: pending, and the web app's settings are read, so an answer given before is known. */
export function useAndroidOpen(): boolean {
  return useOpen("android", "androidNotNow");
}

/** The player tapped Download on the notice in this launch. */
export function useAndroidDownloaded(): boolean {
  return useStore(installStore, (state) => state.downloaded);
}

/** The Android browser is known to be Chrome, so the notice names it. */
export function useAndroidChrome(): boolean {
  return useStore(installStore, (state) => state.chrome);
}

/** The browser runs the app on Android, whatever the player answered: what the Settings rows read (the Android app row, and the web app's install row that names the web app beside it). */
export function useAndroidNeeded(): boolean {
  return useStore(installStore, (state) => state.android);
}

export function useStepsNeeded(): boolean {
  return useStore(installStore, (state) => state.steps);
}

/** The browser that needs the steps is Safari, so they name it; any other says "this browser". */
export function useStepsSafari(): boolean {
  return useStore(installStore, (state) => state.safari);
}

export function useInstallPrompt(): InstallPrompt | null {
  return useStore(installStore, (state) => state.prompt);
}

export function useBackedUpAt(): number | null {
  return useStore(webPrefsStore, (state) => state.prefs.backedUpAt);
}

export function useWebPrefsLoaded(): boolean {
  return useStore(webPrefsStore, (state) => state.loaded);
}
