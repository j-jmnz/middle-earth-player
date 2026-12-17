// Which of the export's files the service worker holds in which cache (docs/architecture.md, Web app). The shell is what the app needs to open and play, so it is stored
// whole when the worker installs. The large files are fetched when first used and kept in a cache that outlives a version: the card pictures, the music loops, the booklets
// and what only a booklet reads (pdf.js's character maps, colour profiles, fonts and WebAssembly). Paths are relative to the export, with no leading slash.

export type Kind = "shell" | "files";

/** The folder of the fan-made pictures: `fan-made/<sha256>`, which the Worker answers from the publisher's bucket (webapp/fan-made.ts). The build's list names none of them, so the worker keeps one by its path alone. */
export const FAN_MADE_FOLDER = "fan-made/";

/** Whether `key` (keyOf's spelling) names a fan-made picture: the folder and a SHA-256 in lower-case hex. */
export const isFanMadeKey = (key: string): boolean => /^fan-made\/[0-9a-f]{64}$/.test(key);

/**
 * The folders of the language card pictures: `pictures-it/<sha256>`, `pictures-es/<sha256>`, `pictures-de/<sha256>`. The page fetches a picture from its server (the Italian community's bucket, or the site's own
 * `/pictures/<language>/<sha256>`) and keeps it here under the site's own path; the worker answers these folders from the cache only and never from the network (fetch-handler.ts, `fromKeptOnly`). The build's list
 * names none of them, so the worker keeps one by its path alone.
 */
export const LANGUAGE_FOLDERS: readonly string[] = ["pictures-it/", "pictures-es/", "pictures-de/"];

/** Whether `key` (keyOf's spelling) names a language picture: one of the folders and a SHA-256 in lower-case hex. */
export const isLanguageKey = (key: string): boolean => /^pictures-(?:it|es|de)\/[0-9a-f]{64}$/.test(key);

/** The folders of the large files. A file is large when its path starts with one of these. */
export const FILES_FOLDERS: readonly string[] = [
  "assets/assets/scans/",
  "assets/assets/music/",
  "assets/assets/booklets/",
  "pdfjs/cmaps/",
  "pdfjs/iccs/",
  "pdfjs/standard_fonts/",
  "pdfjs/wasm/",
  FAN_MADE_FOLDER,
  ...LANGUAGE_FOLDERS,
];

/** The file Android reads to verify the app's link to this origin (scripts/webapp/site.ts, assetLinks). The browser and the verifier ask the site for it; the worker never holds it. */
export const ASSET_LINKS_FILE = ".well-known/assetlinks.json";

/** The list of language pictures a build holds (`{ es: [sha256…], de: […] }`), which `pnpm webapp deploy` reads to bind their bucket (scripts/webapp/deploy-config.ts). Beside the export, never served. */
export const LANGUAGE_FILES_FILE = ".language-files.json";

/** What `pnpm webapp build` writes for Cloudflare and never serves: the worker does not know them. */
export const NOT_SERVED: readonly string[] = ["_headers", ".assetsignore", ".inputs-stamp", LANGUAGE_FILES_FILE, ASSET_LINKS_FILE];

export function kindOf(path: string): Kind {
  return FILES_FOLDERS.some((folder) => path.startsWith(folder)) ? "files" : "shell";
}

/** Whether the worker holds this file at all: it is served by the site and it is not the worker itself. */
export function isHeld(path: string, workerFile: string): boolean {
  return path !== workerFile && !NOT_SERVED.includes(path);
}

/** A path as the cache's key and a request's path are both spelled: each segment decoded, then encoded as encodeURIComponent does, so `table/[saveId].html` and `table/%5BsaveId%5D.html` are one. */
export function keyOf(pathname: string): string | null {
  const parts: string[] = [];
  for (const part of pathname.split("/")) {
    if (part === "") continue;
    try {
      parts.push(encodeURIComponent(decodeURIComponent(part)));
    } catch {
      return null;
    }
  }
  return parts.join("/");
}
