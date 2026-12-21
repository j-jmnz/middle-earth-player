// What the page gets from the shell: whether the platform's screen reader (or any assistive technology) is on, and when that changes; and the window's full screen, which
// the page can read, set and be told of. The page cannot ask a browser the first, and "Auto" (Settings) turns the table into a list for it
// (src/ui/web/accessibility.canvaskit.ts reads this object). Settings, Appearance draws the second as a switch (src/ui/web/full-screen.ts). `handheld` says which handheld PC this is. Nothing else is exposed: no Node, no file,
// no IPC channel but the four of the fan-made pictures (fanMade), the four of the official pictures (pictures) the four of the Italian pictures (languagePictures) and the four of the Spanish and German pictures (sitePictures). The preload runs sandboxed, so it imports only Electron's renderer modules and ./identity.ts (bundled in).
import { contextBridge, ipcRenderer } from "electron";

import { CHANNEL_UPDATE_APPLY, CHANNEL_UPDATE_CHANGED, CHANNEL_UPDATE_CHECK, CHANNEL_UPDATE_STATE, CHANNEL_CHANGED, CHANNEL_FAN_MADE_FETCH, CHANNEL_FAN_MADE_FREE, CHANNEL_FAN_MADE_HELD, CHANNEL_FAN_MADE_REMOVE, CHANNEL_FULL_SCREEN_CHANGED, CHANNEL_FULL_SCREEN_GET, CHANNEL_FULL_SCREEN_SET, CHANNEL_GET, CHANNEL_HANDHELD, CHANNEL_LANGUAGE_FETCH, CHANNEL_LANGUAGE_FREE, CHANNEL_LANGUAGE_HELD, CHANNEL_LANGUAGE_REMOVE, CHANNEL_PICTURES_FETCH, CHANNEL_PICTURES_FREE, CHANNEL_PICTURES_HELD, CHANNEL_PICTURES_REMOVE, CHANNEL_SITE_FETCH, CHANNEL_SITE_FREE, CHANNEL_SITE_HELD, CHANNEL_SITE_REMOVE, DESKTOP_API } from "./identity.ts";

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

// The computer does not change under a page, so it is asked once.
const handheld: unknown = ipcRenderer.sendSync(CHANNEL_HANDHELD);

const updateListeners = new Set<(value: unknown) => void>();
ipcRenderer.on(CHANNEL_UPDATE_CHANGED, (_event, value: unknown) => {
  for (const listener of [...updateListeners]) listener(value);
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
  /** Which handheld PC this is, "steam" or "windows", or "none" (desktop/handheld.ts). */
  handheld: (): string => (typeof handheld === "string" ? handheld : "none"),
  fullScreen: (): boolean => fullScreen,
  /** Asks the window to enter or leave full screen; `onFullScreenChanged` says when it has. */
  setFullScreen: (on: boolean): void => {
    ipcRenderer.send(CHANNEL_FULL_SCREEN_SET, on === true);
  },
  /**
   * The fan-made pictures' folder (desktop/fan-made.ts): the main process downloads, checks and keeps a picture by its SHA-256, and the page reads it at `app://middle-earth-player/fan-made/<sha256>`.
   * The page never asks the site itself, and a hash is all it can name.
   */
  fanMade: {
    held: (): Promise<Record<string, number>> => ipcRenderer.invoke(CHANNEL_FAN_MADE_HELD) as Promise<Record<string, number>>,
    fetch: (sha256: string): Promise<string | null> => ipcRenderer.invoke(CHANNEL_FAN_MADE_FETCH, sha256) as Promise<string | null>,
    remove: (sha256: string): Promise<void> => ipcRenderer.invoke(CHANNEL_FAN_MADE_REMOVE, sha256) as Promise<void>,
    free: (): Promise<number | null> => ipcRenderer.invoke(CHANNEL_FAN_MADE_FREE) as Promise<number | null>,
  },
  /**
   * The official pictures' folder in a build that downloads them (desktop/fan-made.ts, `officialAddress`): the main process downloads a picture from its file name on the site, checks it against its SHA-256
   * and keeps it under that hash, and the page reads it at `app://middle-earth-player/pictures/<sha256>`. The page never asks the site itself.
   */
  pictures: {
    held: (): Promise<Record<string, number>> => ipcRenderer.invoke(CHANNEL_PICTURES_HELD) as Promise<Record<string, number>>,
    fetch: (sha256: string, name: string): Promise<string | null> => ipcRenderer.invoke(CHANNEL_PICTURES_FETCH, sha256, name) as Promise<string | null>,
    remove: (sha256: string): Promise<void> => ipcRenderer.invoke(CHANNEL_PICTURES_REMOVE, sha256) as Promise<void>,
    free: (): Promise<number | null> => ipcRenderer.invoke(CHANNEL_PICTURES_FREE) as Promise<number | null>,
  },
  /**
   * The Italian pictures' folder (desktop/fan-made.ts, `languageAddress`): the main process downloads a picture from its path on the owner's bucket, checks it against its SHA-256 and keeps it under that hash,
   * and the page reads it at `app://middle-earth-player/pictures-it/<sha256>`. The page never asks the bucket itself.
   */
  languagePictures: {
    held: (): Promise<Record<string, number>> => ipcRenderer.invoke(CHANNEL_LANGUAGE_HELD) as Promise<Record<string, number>>,
    fetch: (sha256: string, path: string): Promise<string | null> => ipcRenderer.invoke(CHANNEL_LANGUAGE_FETCH, sha256, path) as Promise<string | null>,
    remove: (sha256: string): Promise<void> => ipcRenderer.invoke(CHANNEL_LANGUAGE_REMOVE, sha256) as Promise<void>,
    free: (): Promise<number | null> => ipcRenderer.invoke(CHANNEL_LANGUAGE_FREE) as Promise<number | null>,
  },
  /**
   * The Spanish and German pictures' folders (desktop/fan-made.ts, `siteAddress`): the main process downloads a picture from the site at `/pictures/<language>/<sha256>`, checks it against its SHA-256 and keeps
   * it under that hash in the language's folder, and the page reads it at `app://middle-earth-player/pictures-<language>/<sha256>`. Each call names the language (`es` or `de`; the main process refuses any other).
   * An older shell lacks this object, and the page then offers neither language.
   */
  sitePictures: {
    held: (language: string): Promise<Record<string, number>> => ipcRenderer.invoke(CHANNEL_SITE_HELD, language) as Promise<Record<string, number>>,
    fetch: (language: string, sha256: string): Promise<string | null> => ipcRenderer.invoke(CHANNEL_SITE_FETCH, language, sha256) as Promise<string | null>,
    remove: (language: string, sha256: string): Promise<void> => ipcRenderer.invoke(CHANNEL_SITE_REMOVE, language, sha256) as Promise<void>,
    free: (): Promise<number | null> => ipcRenderer.invoke(CHANNEL_SITE_FREE) as Promise<number | null>,
  },
  /**
   * The app's own update (desktop/updates.ts): the shell asks the update server, checks the signature and the hashes, and keeps the download in the profile. The page reads the state, asks, and applies
   * on the player's tap, which restarts the shell. The page never asks the server itself.
   */
  updates: {
    state: (): Promise<unknown> => ipcRenderer.invoke(CHANNEL_UPDATE_STATE),
    check: (): Promise<unknown> => ipcRenderer.invoke(CHANNEL_UPDATE_CHECK),
    apply: (): Promise<unknown> => ipcRenderer.invoke(CHANNEL_UPDATE_APPLY),
    onChanged: (listener: (value: unknown) => void): (() => void) => {
      updateListeners.add(listener);
      return () => {
        updateListeners.delete(listener);
      };
    },
  },
  /** Calls `listener` when the window enters or leaves full screen, by Settings, F11 or the menu; returns the way to stop. */
  onFullScreenChanged: (listener: (value: boolean) => void): (() => void) => {
    fullScreenListeners.add(listener);
    return () => {
      fullScreenListeners.delete(listener);
    };
  },
});
