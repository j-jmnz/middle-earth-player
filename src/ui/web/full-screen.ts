// The desktop window's full screen, as Settings, Appearance draws it (src/screens/settings/web/full-screen-row.tsx): the shell's preload puts it on `window` (desktop/preload.ts), so the
// switch reads the window's state, sets it and hears F11 or the menu change it. In full screen the menu bar is hidden on Linux and Windows, and a Steam Deck has no F11 key,
// so the switch is the way out that needs no key. A browser has no shell: `fullScreenOffered` is false and the row is not drawn (a browser leaves its own full screen by Escape).
// Web only: the phone's files never read it.
import { desktopApi } from "./desktop-api";

// How long a request shows as the switch's state while the window has not said it changed (macOS animates into full screen for about a second); after it, the window's own.
export const REQUEST_SHOWN_MS = 3000;

// The words a Settings search finds the row by, besides its name: what a player stuck in full screen may type.
const SEARCH_WORDS = ["full", "screen", "fullscreen", "window", "windowed", "f11", "menu", "bar", "exit", "leave", "kiosk"];

type Desktop = { fullScreen: () => boolean; setFullScreen: (on: boolean) => void; onFullScreenChanged: (listener: (on: boolean) => void) => () => void };

function desktop(): Desktop | null {
  const api = desktopApi();
  if (api === null) return null;
  const { fullScreen, setFullScreen, onFullScreenChanged } = api as Partial<Desktop>;
  return typeof fullScreen === "function" && typeof setFullScreen === "function" && typeof onFullScreenChanged === "function" ? { fullScreen, setFullScreen, onFullScreenChanged } : null;
}

// The state the player last asked for, shown until the window says it changed or REQUEST_SHOWN_MS pass (a refusal then moves the switch back), and who to tell when it ends.
let requested: boolean | null = null;
let requestTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();
// The one subscription to the shell, held while any listener is.
let stopShell: (() => void) | null = null;

function settle(): void {
  if (requestTimer !== null) clearTimeout(requestTimer);
  requestTimer = null;
  requested = null;
  for (const listener of [...listeners]) listener();
}

/** Whether this page runs in the desktop shell, which can put its window in full screen. */
export function fullScreenOffered(): boolean {
  return desktop() !== null;
}

/** Whether the window is in full screen, or is asked to be, as the switch shows it; false without the shell. */
export function isFullScreen(): boolean {
  const api = desktop();
  if (api === null) return false;
  return requested ?? api.fullScreen();
}

/** Asks the window to enter or leave full screen, and shows the request at once; nothing without the shell. */
export function setFullScreen(on: boolean): void {
  const api = desktop();
  if (api === null) return;
  if (requestTimer !== null) clearTimeout(requestTimer);
  requested = on;
  requestTimer = setTimeout(settle, REQUEST_SHOWN_MS);
  for (const listener of [...listeners]) listener();
  api.setFullScreen(on);
}

/** For useSyncExternalStore: calls `listener` when the switch's state changes (a request, or the window entering or leaving full screen), and returns the way to stop. */
export function subscribeFullScreen(listener: () => void): () => void {
  listeners.add(listener);
  if (stopShell === null) stopShell = desktop()?.onFullScreenChanged(settle) ?? null;
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0 || stopShell === null) return;
    stopShell();
    stopShell = null;
  };
}

/** Whether a Settings search finds the Full screen row: in the desktop app, every word of the query starts one of its words. */
export function fullScreenSearched(query: string): boolean {
  const asked = query.toLowerCase().split(/\s+/).filter(Boolean);
  return fullScreenOffered() && asked.length > 0 && asked.every((word) => SEARCH_WORDS.some((each) => each.startsWith(word)));
}
