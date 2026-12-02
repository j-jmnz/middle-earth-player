// What the web app's screens read of the install state (docs/architecture.md, Web app): each hook subscribes to one narrow thing.
import { useStore } from "zustand";

import { installStore, type InstallPrompt } from "./install-store";
import { webPrefsStore } from "./prefs";

/** The install steps are still to be answered: the browser needs them and the player has not said "Not now". They come before the pictures question, since a game played in the tab is lost. */
export function useStepsPending(): boolean {
  const steps = useStore(installStore, (state) => state.steps);
  const notNow = useStore(webPrefsStore, (state) => state.prefs.installNotNow);
  return steps && !notNow;
}

/** The steps' sheet is open: pending, and the web app's settings are read, so a "Not now" given before is known. */
export function useStepsOpen(): boolean {
  const pending = useStepsPending();
  const loaded = useStore(webPrefsStore, (state) => state.loaded);
  return pending && loaded;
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
