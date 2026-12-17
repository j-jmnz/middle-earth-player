// The web platform's side of the language downloads: in the web app the large-file cache (web-backend.ts, docs/architecture.md, Web app, Pictures); in the desktop app (docs/architecture.md, Language pictures on every
// platform) the preload's `languagePictures` object for Italian and `sitePictures` for Spanish and German, whose main-process halves download, check and keep the pictures in the profile's `pictures-it`, `pictures-es` and
// `pictures-de` folders (desktop/fan-made.ts). A picture is read at `app://middle-earth-player/pictures-<language>/<sha256>`, an address of the page's own origin. The main process asks the server, so the page's CORS
// answer is not needed. Served in place of backend.ts on the web platform only, and there a backend only inside the desktop shell. An older shell has no `sitePictures`: Spanish and German are not offered there.
import { desktopApi } from "../../../ui/web/desktop-api";
import { webAppBuild } from "../../nav/webapp";
import { backendOver } from "../fan-made/backend.canvaskit";
import type { Backend } from "../fan-made/run";
import { FILES_CACHE } from "../../../ui/web/offline-cache";
import { addressOf, LANGUAGE_CODES, picturesPathOf, pathsOf, type LanguageCode } from "./files";
import { LISTED } from "./source";
import { webBackend, type CacheLike } from "./web-backend";

type Shell = {
  held(): Promise<Record<string, number>>;
  fetch(sha256: string, path: string): Promise<string | null>;
  remove(sha256: string): Promise<void>;
  free(): Promise<number | null>;
};

// The site's pictures (Spanish, German): one shell for both folders, every call naming the language.
type SiteShell = {
  held(language: string): Promise<Record<string, number>>;
  fetch(language: string, sha256: string): Promise<string | null>;
  remove(language: string, sha256: string): Promise<void>;
  free(): Promise<number | null>;
};

function objectOf(key: string): Record<string, unknown> | null {
  const found = desktopApi()?.[key];
  return typeof found === "object" && found !== null ? (found as Record<string, unknown>) : null;
}

function shellOf(): Shell | null {
  const shell = objectOf("languagePictures") as Partial<Shell> | null;
  return shell && typeof shell.held === "function" && typeof shell.fetch === "function" && typeof shell.remove === "function" && typeof shell.free === "function" ? (shell as Shell) : null;
}

function siteShellOf(): SiteShell | null {
  const shell = objectOf("sitePictures") as Partial<SiteShell> | null;
  return shell && typeof shell.held === "function" && typeof shell.fetch === "function" && typeof shell.remove === "function" && typeof shell.free === "function" ? (shell as SiteShell) : null;
}

// A hash the list does not name, or a path of another form, is never sent to the shell.
function backendOf(found: Shell): Backend {
  const paths = pathsOf(LISTED.it);
  return backendOver(
    found,
    (sha256) => {
      const path = paths.get(sha256);
      return path !== undefined && addressOf("it", path) !== null ? found.fetch(sha256, path) : Promise.resolve("failed");
    },
    picturesPathOf("it"),
  );
}

// The site's address is built from the language and the hash alone; the list still has to name the hash.
function siteBackendOf(found: SiteShell, code: LanguageCode): Backend {
  const paths = pathsOf(LISTED[code]);
  return backendOver(
    { held: () => found.held(code), remove: (sha256) => found.remove(code, sha256), free: () => found.free() },
    (sha256) => (paths.has(sha256) ? found.fetch(code, sha256) : Promise.resolve("failed")),
    picturesPathOf(code),
  );
}

const shell = webAppBuild() ? null : shellOf();
const siteShell = webAppBuild() ? null : siteShellOf();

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
const inPage = (code: LanguageCode): Backend | null =>
  typeof window === "undefined"
    ? null
    : webBackend(LISTED[code], { language: code, cache: openCache, fetch: (url, init) => fetch(url, init), digest: digestOf, origin: window.location.origin, free: roomLeft });

function backendFor(code: LanguageCode): Backend | null {
  if (webAppBuild()) return inPage(code);
  if (code === "it") return shell ? backendOf(shell) : null;
  return siteShell ? siteBackendOf(siteShell, code) : null;
}

function backendsOf(): Partial<Record<LanguageCode, Backend>> {
  const found: Partial<Record<LanguageCode, Backend>> = {};
  for (const code of LANGUAGE_CODES) {
    const backend = backendFor(code);
    if (backend) found[code] = backend;
  }
  return found;
}

export const languageBackends: Readonly<Partial<Record<LanguageCode, Backend>>> = backendsOf();
