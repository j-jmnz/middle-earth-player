// The web app's install state (docs/architecture.md, Web app): whether the browser needs the Home Screen steps (iOS, in a tab), whether it runs on Android, and the install prompt a Chromium browser hands the page.
// Neither is stored: the first is a fact of this launch, the second an event the browser fires and takes back. The player's "Not now" is stored with the web app's settings (prefs.ts).
import { createStore } from "zustand/vanilla";

/** The event Chromium's browsers fire when the app can be installed (not in lib.dom). */
export type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

export type InstallState = {
  /** This browser installs by the Home Screen steps: iOS, in a tab. */
  steps: boolean;
  /** The browser is Safari: the steps name it. Any other browser on iOS is "this browser", since it deletes the games the same way. */
  safari: boolean;
  /** The browser runs the app on Android: the notice that recommends the app from the download (android-sheet.tsx). */
  android: boolean;
  /** The browser's own install prompt, kept from its `beforeinstallprompt`, or null (never fired, used, or the app is installed). */
  prompt: InstallPrompt | null;
  setSteps: (steps: boolean, safari: boolean) => void;
  setAndroid: (android: boolean) => void;
  setPrompt: (prompt: InstallPrompt | null) => void;
};

export const installStore = createStore<InstallState>()((set) => ({
  steps: false,
  safari: true,
  android: false,
  prompt: null,
  setSteps: (steps, safari) => set({ steps, safari }),
  setAndroid: (android) => set({ android }),
  setPrompt: (prompt) => set({ prompt }),
}));

type Win = Pick<Window, "addEventListener">;

let listening = false;

/**
 * Keeps the browser's install prompt for the Install button. Called when the page starts: the event can fire as soon as the page has a manifest and a worker, long before Settings is open.
 * Its own mini-bar is held back (`preventDefault`), since the app offers Install itself. The event is spent by one use, and the app's own install ends it.
 */
export function captureInstallPrompt(win: Win): void {
  if (listening) return;
  listening = true;
  win.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installStore.getState().setPrompt(event as InstallPrompt);
  });
  win.addEventListener("appinstalled", () => installStore.getState().setPrompt(null));
}

/** Asks the browser to install the app. The prompt can be used once, whatever the answer. */
export async function installNow(): Promise<void> {
  const { prompt, setPrompt } = installStore.getState();
  if (!prompt) return;
  setPrompt(null);
  try {
    await prompt.prompt();
    await prompt.userChoice;
  } catch {
    // The browser refused to show it (it was shown already): nothing to say, the Install button is gone.
  }
}
