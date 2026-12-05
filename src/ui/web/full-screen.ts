// The desktop window's full screen, as Settings, Look draws it (src/screens/settings/page.canvaskit.tsx): the shell's preload puts it on `window` (desktop/preload.ts), so the
// switch reads the window's state, sets it and hears F11 or the menu change it. In full screen the menu bar is hidden on Linux and Windows, and a Steam Deck has no F11 key,
// so the switch is the way out that needs no key. A browser has no shell: `fullScreenOffered` is false and the row is not drawn (a browser leaves its own full screen by Escape).
// Web only: the phone's files never read it.

// The name desktop/identity.ts gives the preload's object (src/ui/web/full-screen.test.ts pins the two together).
const DESKTOP_API = "middleEarthDesktop";

type Desktop = { fullScreen: () => boolean; setFullScreen: (on: boolean) => void; onFullScreenChanged: (listener: (on: boolean) => void) => () => void };

function desktop(): Desktop | null {
  const api = (globalThis as Record<string, unknown>)[DESKTOP_API];
  if (typeof api !== "object" || api === null) return null;
  const { fullScreen, setFullScreen, onFullScreenChanged } = api as Partial<Desktop>;
  return typeof fullScreen === "function" && typeof setFullScreen === "function" && typeof onFullScreenChanged === "function" ? { fullScreen, setFullScreen, onFullScreenChanged } : null;
}

/** Whether this page runs in the desktop shell, which can put its window in full screen. */
export function fullScreenOffered(): boolean {
  return desktop() !== null;
}

/** Whether the window is in full screen now; false without the shell. */
export function isFullScreen(): boolean {
  return desktop()?.fullScreen() ?? false;
}

/** Asks the window to enter or leave full screen; nothing without the shell. */
export function setFullScreen(on: boolean): void {
  desktop()?.setFullScreen(on);
}

/** For useSyncExternalStore: calls `listener` when the window enters or leaves full screen, and returns the way to stop. */
export function subscribeFullScreen(listener: () => void): () => void {
  return desktop()?.onFullScreenChanged(() => listener()) ?? (() => undefined);
}
