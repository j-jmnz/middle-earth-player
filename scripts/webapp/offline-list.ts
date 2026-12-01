// The list of the large files the picture queue sizes its downloads from (docs/architecture.md, Web app). `pnpm webapp build` writes it as `offline-files.json` in the export,
// a shell file the worker keeps at install: for each kind of large file the folder it lives in and each file's name with its size in bytes. The names carry the content hash, so a
// release that changes a picture lists it under a new name. Pure, so offline-list.test.ts runs it.
import type { OfflineFolder, OfflineKind, OfflineList } from "../../src/ui/web/offline-cache.ts";
import { FILES_FOLDERS } from "../../webapp/sw/kinds.ts";
import type { SiteFile } from "./site.ts";

/** The kinds of large file and the folders each holds, as the queue and the Pictures page group them. */
export const OFFLINE_KINDS = {
  pictures: ["assets/assets/scans/"],
  music: ["assets/assets/music/"],
  booklets: ["assets/assets/booklets/", "pdfjs/cmaps/", "pdfjs/iccs/", "pdfjs/standard_fonts/", "pdfjs/wasm/"],
} as const satisfies Record<OfflineKind, readonly string[]>;

/** The list for the export's served files (`files`, without the ones left out for their size). */
export function offlineList(files: readonly SiteFile[]): OfflineList {
  const kinds = { pictures: [], music: [], booklets: [] } as Record<OfflineKind, OfflineFolder[]>;
  for (const kind of Object.keys(OFFLINE_KINDS) as OfflineKind[]) {
    for (const folder of OFFLINE_KINDS[kind]) {
      const entries = files.filter((file) => file.path.startsWith(folder)).sort((a, b) => (a.path < b.path ? -1 : 1));
      if (entries.length > 0) kinds[kind].push({ folder, files: Object.fromEntries(entries.map((file) => [file.path.slice(folder.length), file.size])) });
    }
  }
  return { version: 1, kinds };
}

/** Every folder the list names is one the worker keeps as a large file (kinds.ts): a folder added in one place and not the other would be fetched and never kept. */
export function listedFolders(): string[] {
  return Object.values(OFFLINE_KINDS).flat();
}

export function unkeptFolders(): string[] {
  return listedFolders().filter((folder) => !FILES_FOLDERS.includes(folder));
}
