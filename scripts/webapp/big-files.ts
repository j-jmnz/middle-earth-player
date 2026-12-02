// The list of the files over Cloudflare's asset limit that `pnpm webapp build` writes (webapp/big-files.ts says what reads it): each file's path, size, SHA-256 and type, with the
// headers every response of the site carries, so the Worker answers such a file with the isolation pair and the CSP that `_headers` gives the static assets.
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import path from "node:path";

import { contentType } from "../../desktop/serve.ts";
import { BIG_FILES_PATH, type BigFile, type BigFileList } from "../../webapp/big-files.ts";
import { SITE_HEADERS, type SiteFile } from "./site.ts";

/** Where the list is written in the export. */
export const BIG_FILES_FILE = BIG_FILES_PATH.slice(1);

/** The SHA-256 of a file, read as a stream: a booklet is tens of megabytes. */
export function sha256Of(file: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = createHash("sha256");
    createReadStream(file).on("data", (chunk) => hash.update(chunk)).on("error", reject).on("end", () => resolve(hash.digest("hex")));
  });
}

/** The list for the export's oversize files, sorted by path so a build of the same files writes the same list. */
export async function bigFileList(dir: string, large: readonly SiteFile[]): Promise<BigFileList> {
  const files: BigFile[] = [];
  for (const file of [...large].sort((a, b) => (a.path < b.path ? -1 : 1))) {
    files.push({ path: file.path, size: file.size, sha256: await sha256Of(path.join(dir, file.path)), type: contentType(file.path) });
  }
  return { version: 1, headers: SITE_HEADERS.map(([name, value]): [string, string] => [name, value]), files };
}

export const bigFilesText = (list: BigFileList): string => `${JSON.stringify(list)}\n`;
