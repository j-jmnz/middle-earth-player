// What the page gets from the shell: whether the platform's screen reader (or any assistive technology) is on, and when that changes; and the window's full screen, which
// the page can read, set and be told of. The page cannot ask a browser the first, and "Follow screen reader" (Settings) turns the table into a list for it
// (src/ui/web/accessibility.canvaskit.ts reads this object). Settings, Look draws the second as a switch (src/ui/web/full-screen.ts). Nothing else is exposed: no Node, no file,
// no IPC channel. The preload runs sandboxed, so it imports only Electron's renderer modules and ./identity.ts (bundled in).
import { contextBridge, ipcRenderer } from "electron";

import { CHANNEL_CHANGED, CHANNEL_FULL_SCREEN_CHANGED, CHANNEL_FULL_SCREEN_GET, CHANNEL_FULL_SCREEN_SET, CHANNEL_GET, DESKTOP_API } from "./identity.ts";

let enabled = ipcRenderer.sendSync(CHANNEL_GET) === true;
const listeners = new Set<(value: boolean) => void>();
ipcRenderer.on(CHANNEL_CHANGED, (_event, value: unknown) => {
  enabled = value === true;
  for (const listener of [...listeners]) listener(enabled);
});

let fullScreen = ipcRenderer.sendSync(CHANNEL_FULL_SCREEN_GET) === true;
const fullScreenListeners = new Set<(value: boolean) => void>();
ipcRenderer.on(CHANNEL_FULL_SCREEN_CHANGED, (_event, value: unknown) => {
  fullScreen = value === true;
  for (const listener of [...fullScreenListeners]) listener(fullScreen);
});

contextBridge.exposeInMainWorld(DESKTOP_API, {
  accessibilitySupportEnabled: (): boolean => enabled,
  /** Calls `listener` when the flag changes; returns the way to stop. */
  onAccessibilitySupportChanged: (listener: (value: boolean) => void): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  fullScreen: (): boolean => fullScreen,
  /** Asks the window to enter or leave full screen; `onFullScreenChanged` says when it has. */
  setFullScreen: (on: boolean): void => {
    ipcRenderer.send(CHANNEL_FULL_SCREEN_SET, on === true);
  },
  /** Calls `listener` when the window enters or leaves full screen, by Settings, F11 or the menu; returns the way to stop. */
  onFullScreenChanged: (listener: (value: boolean) => void): (() => void) => {
    fullScreenListeners.add(listener);
    return () => {
      fullScreenListeners.delete(listener);
    };
  },
});
