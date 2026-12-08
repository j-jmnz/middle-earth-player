// The official pictures a phone or desktop build downloads instead of bundling (docs/architecture.md, Official pictures on the phone and the desktop). The site serves every packed picture of its own build as a
// static file, `assets/assets/scans/<key>.<md5>.<ext>`, and lists them in `offline-files.json` (scripts/webapp/offline-list.ts). A release's pack asks the site for that list (`PACK_DOWNLOADS=1`,
// docs/development.md, Official pictures in a build) and splits its packed pictures in two: one the site serves under the same name and size becomes a row of src/screens/images/official/list.ts (key, site
// name, SHA-256, size, pixels), which the app downloads once and keeps through every update; one the site does not serve yet (a new card, a changed scan) stays bundled, so a release never offers a
// download that fails. The rows and a second scan map of the bundled rest are written beside the packed pictures (`THIN_LIST`, `THIN_MAP`), and `pnpm assets thin` puts them in the list's and the scan
// map's place in the builds that download (scripts/build/thin-map.ts); the web app's build keeps the whole map and the empty list. A plain pack asks nothing and writes neither file. Every pack writes the
// empty list, as it writes the whole scan map. Pure over its inputs, so pack-official.test.ts runs it.
import { createHash } from "node:crypto";
import { rmSync, writeFileSync } from "node:fs";

import { sha256 } from "../data/sources/fetch.ts";
import type { Log } from "../log.ts";

/** The environment variable that asks the pack for the rows; the release workflow sets it on the assets job. */
export const ASK_VARIABLE = "PACK_DOWNLOADS";

/** The site the apps ask (src/screens/images/official/files.ts, `OFFICIAL_SITE` and `OFFICIAL_PATH`; the script does not import that file, so the test holds them equal). */
export const SITE = "https://ringsplayer.app";
export const SCANS_FOLDER = "assets/assets/scans/";
export const LIST_URL = `${SITE}/offline-files.json`;

/** The file names of the rows and of the second scan map, in the folder of the packed pictures (assets/scans), so the release's artifact carries them. */
export const THIN_LIST = "thin-list.ts";
export const THIN_MAP = "thin-map.ts";

/** A packed picture, as pack-scans.ts writes it: the scan map's key, its file in assets/scans and its pixels. */
export type Packed = { code: string; filename: string; width: number; height: number };

export type OfficialRow = { key: string; name: string; sha256: string; size: number; width: number; height: number };

/** A site file name of a picture: the packed file's name with the MD5 of its bytes before the extension, as the web export names a bundled file. Nothing else is a row's name. */
export const SITE_NAME = /^[0-9A-Za-z][0-9A-Za-z._-]*\.[0-9a-f]{32}\.(?:jpg|png)$/;

/** The name the web export gives a packed file with these bytes: `01001.B.jpg` becomes `01001.B.<md5>.jpg`. */
export function siteName(filename: string, body: Uint8Array): string {
  const dot = filename.lastIndexOf(".");
  return `${filename.slice(0, dot)}.${createHash("md5").update(body).digest("hex")}${filename.slice(dot)}`;
}

/** The official pictures a site's list of files names: file name to size in bytes. A folder with an `origin` is a fan-made publisher's and is left out; anything that is no list gives none. */
export function servedPictures(list: unknown): Map<string, number> {
  const served = new Map<string, number>();
  const folders = (list as { kinds?: { pictures?: unknown } } | null)?.kinds?.pictures;
  if (!Array.isArray(folders)) return served;
  for (const folder of folders as ({ folder?: unknown; origin?: unknown; files?: unknown } | null)[]) {
    if (folder?.folder !== SCANS_FOLDER || folder.origin !== undefined || typeof folder.files !== "object" || folder.files === null) continue;
    for (const [name, size] of Object.entries(folder.files)) if (SITE_NAME.test(name) && typeof size === "number") served.set(name, size);
  }
  return served;
}

/**
 * The packed pictures split in two: a row for each the site serves under the same name and size, and the rest, which stay bundled. Two keys with the same bytes are two rows of one hash; the app keeps one
 * file for them.
 */
export function splitPacked(packed: readonly Packed[], read: (filename: string) => Uint8Array, served: ReadonlyMap<string, number>): { rows: OfficialRow[]; bundled: Packed[] } {
  const rows: OfficialRow[] = [];
  const bundled: Packed[] = [];
  for (const entry of packed) {
    const body = read(entry.filename);
    const name = siteName(entry.filename, body);
    if (SITE_NAME.test(name) && served.get(name) === body.byteLength) rows.push({ key: entry.code, name, sha256: sha256(body), size: body.byteLength, width: entry.width, height: entry.height });
    else bundled.push(entry);
  }
  return { rows, bundled };
}

/** The source of list.ts for these rows: one row a line, with no `require` of any file. */
export function listSource(rows: readonly OfficialRow[]): string {
  const lines = rows.map((row) => `  { key: ${JSON.stringify(row.key)}, name: ${JSON.stringify(row.name)}, sha256: ${JSON.stringify(row.sha256)}, size: ${row.size}, width: ${row.width}, height: ${row.height} },`);
  const body = lines.length > 0 ? `\n${lines.join("\n")}\n` : "";
  return `import type { OfficialFile } from "./files";\n\n// Leave this array empty in git. scripts/build/pack-scans.ts replaces it in a release's assets job with the official pictures the site serves (rows only: a build that downloads them bundles none of them).\nexport const OFFICIAL_FILES: readonly OfficialFile[] = [${body}];\n`;
}

export type OfficialPackOptions = {
  asked: boolean;
  packed: readonly Packed[];
  read: (filename: string) => Uint8Array;
  /** The site's list of files, parsed; throws when the site does not answer. */
  siteList: () => Promise<unknown>;
  /** src/screens/images/official/list.ts: every pack writes it empty, beside the whole scan map. */
  listPath: string;
  thinListPath: string;
  thinMapPath: string;
  /** Writes a scan map of these pictures to a path (pack-scans.ts, `writeScanMap`). */
  writeMap: (mapPath: string, packed: readonly Packed[]) => void;
  log: Pick<Log, "info" | "warn" | "notice">;
};

/**
 * Writes the empty list, and when asked the rows and the second scan map beside the packed pictures. Not asked: neither file (earlier ones are deleted) and no request. Asked: the rows of the pictures the
 * site serves and a map of the rest. A site that does not answer, or that serves none of the pictures, leaves every picture bundled with one warning: the installers are then as large as before, and nothing a player needs is missing.
 */
export async function packOfficial(options: OfficialPackOptions): Promise<OfficialRow[]> {
  writeFileSync(options.listPath, listSource([]));
  if (!options.asked) {
    rmSync(options.thinListPath, { force: true });
    rmSync(options.thinMapPath, { force: true });
    return [];
  }
  let served = new Map<string, number>();
  try {
    served = servedPictures(await options.siteList());
  } catch (error: unknown) {
    options.log.warn(`${LIST_URL} did not answer (${error instanceof Error ? error.message : "no answer"}), so every picture stays bundled and the installers keep their full size`);
  }
  const { rows, bundled } = splitPacked(options.packed, options.read, served);
  if (rows.length === 0) options.log.warn(`${SITE} serves none of the ${options.packed.length} packed pictures, so every picture stays bundled and the installers keep their full size`);
  writeFileSync(options.thinListPath, listSource(rows));
  options.writeMap(options.thinMapPath, bundled);
  const bytes = rows.reduce((total, row) => total + row.size, 0);
  options.log.notice(`${rows.length} official picture${rows.length === 1 ? "" : "s"} (${Math.round(bytes / 1048576)} MB) listed for download; ${bundled.length} the site does not serve yet stay bundled (pnpm assets thin applies it to a build)`);
  return rows;
}
