// The list of the large files the picture queue sizes its downloads from (docs/architecture.md, Web app). `pnpm webapp build` writes it as `offline-files.json` in the export,
// a shell file the worker keeps at install: for each kind of large file the folder it lives in and each file's name with its size in bytes. The names carry the content hash, so a
// release that changes a picture lists it under a new name. Pure, so offline-list.test.ts runs it.
import type { OfflineFolder, OfflineKind, OfflineList } from "../../src/ui/web/offline-cache.ts";
import { FAN_MADE_FOLDER, FILES_FOLDERS } from "../../webapp/sw/kinds.ts";
import type { FanMadePlan } from "./fan-made-pictures.ts";
import type { SiteFile } from "./site.ts";

/** The kinds of large file and the folders each holds, as the queue and the Pictures page group them. */
export const OFFLINE_KINDS = {
  pictures: ["assets/assets/scans/", FAN_MADE_FOLDER],
  music: ["assets/assets/music/"],
  booklets: ["assets/assets/booklets/", "pdfjs/cmaps/", "pdfjs/iccs/", "pdfjs/standard_fonts/", "pdfjs/wasm/"],
} as const satisfies Record<OfflineKind, readonly string[]>;

/**
 * The list for the export's served files (`files`, without the ones left out for their size). `fanMade` adds a folder of pictures for each publisher (the files are no file of the export: the Worker
 * answers each by its hash, webapp/fan-made.ts) and the fan-made campaigns; with none the list is what it was.
 */
export function offlineList(files: readonly SiteFile[], fanMade?: FanMadePlan): OfflineList {
  const kinds = { pictures: [], music: [], booklets: [] } as Record<OfflineKind, OfflineFolder[]>;
  for (const kind of Object.keys(OFFLINE_KINDS) as OfflineKind[]) {
    for (const folder of OFFLINE_KINDS[kind]) {
      const entries = files.filter((file) => file.path.startsWith(folder)).sort((a, b) => (a.path < b.path ? -1 : 1));
      if (entries.length > 0) kinds[kind].push({ folder, files: Object.fromEntries(entries.map((file) => [file.path.slice(folder.length), file.size])) });
    }
  }
  for (const publisher of [...new Set((fanMade?.pictures ?? []).map((picture) => picture.publisher))].sort()) {
    const own = (fanMade?.pictures ?? []).filter((picture) => picture.publisher === publisher);
    kinds.pictures.push({
      folder: FAN_MADE_FOLDER,
      origin: publisher,
      files: Object.fromEntries(own.map((picture) => [picture.sha256, picture.size] as const).sort(([a], [b]) => (a < b ? -1 : 1))),
      pictures: Object.fromEntries(own.map((picture) => [picture.key, [picture.sha256, picture.width, picture.height] as [string, number, number]] as const)),
    });
  }
  const campaigns = fanMade?.campaigns ?? {};
  return { version: 1, kinds, ...(Object.keys(campaigns).length > 0 ? { campaigns } : {}) };
}

/** Every folder the list names is one the worker keeps as a large file (kinds.ts): a folder added in one place and not the other would be fetched and never kept. */
export function listedFolders(): string[] {
  return Object.values(OFFLINE_KINDS).flat();
}

export function unkeptFolders(): string[] {
  return listedFolders().filter((folder) => !FILES_FOLDERS.includes(folder));
}
