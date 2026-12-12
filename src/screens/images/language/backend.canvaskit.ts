// The web platform's side of the Italian downloads: in the web app the large-file cache (web-backend.ts, docs/architecture.md, Web app); in the desktop app (docs/architecture.md, Fan-made pictures on the phone and the desktop) the preload's `languagePictures` object, whose main-process half downloads, checks and keeps the
// pictures in the profile's `pictures-it` folder (desktop/fan-made.ts, `languageAddress`). A picture is read at `app://middle-earth-player/pictures-it/<sha256>`, an address of the page's own origin. The main process
// asks the bucket, so the page's CORS answer is not needed. Served in place of backend.ts on the web platform only, and there it is a backend only inside the desktop shell.
import { desktopApi } from "../../../ui/web/desktop-api";
import { webAppBuild } from "../../nav/webapp";
import { backendOver } from "../fan-made/backend.canvaskit";
import type { Backend } from "../fan-made/run";
import { FILES_CACHE } from "../../../ui/web/offline-cache";
import { isLanguagePath, LANGUAGE_PICTURES_PATH, pathsOf } from "./files";
import { ITALIAN_LISTED } from "./source";
import { webBackend, type CacheLike } from "./web-backend";

type Shell = {
  held(): Promise<Record<string, number>>;
  fetch(sha256: string, path: string): Promise<string | null>;
  remove(sha256: string): Promise<void>;
  free(): Promise<number | null>;
};

function shellOf(): Shell | null {
  const found = desktopApi()?.["languagePictures"];
  if (typeof found !== "object" || found === null) return null;
  const shell = found as Partial<Shell>;
  return typeof shell.held === "function" && typeof shell.fetch === "function" && typeof shell.remove === "function" && typeof shell.free === "function" ? (shell as Shell) : null;
}

const PATHS = pathsOf(ITALIAN_LISTED);

// A hash the list does not name, or a path of another form, is never sent to the shell.
function backendOf(found: Shell): Backend {
  return backendOver(
    found,
    (sha256) => {
      const path = PATHS.get(sha256);
      return path !== undefined && isLanguagePath(path) ? found.fetch(sha256, path) : Promise.resolve("failed");
    },
    LANGUAGE_PICTURES_PATH,
  );
}

const shell = webAppBuild() ? null : shellOf();

// The large-file cache, or null where the browser has none (a private mode that refuses it).
async function openCache(): Promise<CacheLike | null> {
  try {
    return typeof caches === "undefined" ? null : await caches.open(FILES_CACHE);
  } catch {
    return null;
  }
}

async function digestOf(bytes: ArrayBuffer): Promise<string> {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function roomLeft(): Promise<number | null> {
  try {
    const { quota, usage } = (await navigator.storage?.estimate?.()) ?? {};
    return quota === undefined || usage === undefined ? null : Math.max(0, quota - usage);
  } catch {
    return null;
  }
}

// In the web app the page keeps the pictures itself; on the desktop the shell does.
const inPage = (): Backend | null =>
  typeof window === "undefined" ? null : webBackend(ITALIAN_LISTED, { cache: openCache, fetch: (url, init) => fetch(url, init), digest: digestOf, origin: window.location.origin, free: roomLeft });

export const languageBackend: Backend | null = webAppBuild() ? inPage() : shell ? backendOf(shell) : null;
