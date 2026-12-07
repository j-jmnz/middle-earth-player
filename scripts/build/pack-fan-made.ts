// The fan-made pictures a phone or desktop build can download (docs/architecture.md, Fan-made pictures on the phone and the desktop). No build bundles one (pack-origin.ts); the pack writes their rows (key, publisher,
// SHA-256, size and pixels) into src/screens/images/fan-made/list.ts, which the app reads to offer and verify a download. The rows come from the same plan the web app's list of files does
// (scripts/webapp/fan-made-pictures.ts). A plain pack writes the empty list and reads no picture and no network; the release's assets job asks for the rows (`PACK_FAN_MADE=1`, docs/development.md, Fan-made
// pictures in a build) and each row is kept only when the production site holds its file, so a release never offers a Download that always fails. Pure over its inputs, so pack-fan-made.test.ts runs it.
import { writeFileSync } from "node:fs";

import type { Log } from "../log.ts";
import type { FanMadePicture } from "../webapp/fan-made-pictures.ts";

export type Row = Pick<FanMadePicture, "key" | "publisher" | "sha256" | "size" | "width" | "height">;

/** The environment variable that asks the pack for the rows; the release workflow sets it on the assets job. */
export const ASK_VARIABLE = "PACK_FAN_MADE";

/** The site the apps ask (src/screens/images/fan-made/files.ts, `FAN_MADE_SITE`; the script does not import src/, so the test holds the two equal). */
export const SITE = "https://ringsplayer.app";

/** The part of `fetch` this uses: a HEAD that never follows a redirect, ended by a timeout. */
export type HeadFetch = (url: string, init: { method: "HEAD"; redirect: "error"; signal: AbortSignal }) => Promise<{ status: number }>;

const AT_ONCE = 8;
const TIMEOUT_MS = 20_000;

/** The source of list.ts for these pictures: one row a line, in the plan's order, with no `require` of any file. */
export function listSource(pictures: readonly Row[]): string {
  const rows = pictures.map((picture) => `  { key: ${JSON.stringify(picture.key)}, publisher: ${JSON.stringify(picture.publisher)}, sha256: ${JSON.stringify(picture.sha256)}, size: ${picture.size}, width: ${picture.width}, height: ${picture.height} },`);
  const body = rows.length > 0 ? `\n${rows.join("\n")}\n` : "";
  return `import type { FanMadeFile } from "./files";\n\n// Leave this array empty in git. scripts/build/pack-scans.ts replaces it in a release's assets job with the fan-made pictures the site holds (rows only: no build bundles a fan-made picture).\nexport const FAN_MADE_FILES: readonly FanMadeFile[] = [${body}];\n`;
}

export function writeFanMadeList(listPath: string, pictures: readonly Row[]): void {
  writeFileSync(listPath, listSource(pictures));
}

/** Whether the site holds a picture: 200 yes, 404 or 410 no; anything else, or no answer, is an error that stops the pack. */
async function holds(doFetch: HeadFetch, sha256: string): Promise<boolean> {
  const url = `${SITE}/fan-made/${sha256}`;
  let status: number;
  try {
    status = (await doFetch(url, { method: "HEAD", redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS) })).status;
  } catch (error: unknown) {
    throw new Error(`The site could not be asked whether it holds ${sha256} (${error instanceof Error ? error.message : "no answer"}). A release must not ship without its fan-made pictures by accident: run the pack again when ${SITE} answers`);
  }
  if (status === 200) return true;
  if (status === 404 || status === 410) return false;
  throw new Error(`${url} answered ${status}, which is neither a held file (200) nor a missing one (404). Run the pack again when ${SITE} answers`);
}

/**
 * The rows the pack writes. Not asked: none, and `load` and the network are not touched. Asked: the plan's pictures that the site holds, each file asked once; the ones it lacks are left out with one warning
 * that counts them. A network failure throws.
 */
export async function fanMadeRows(options: { asked: boolean; load: () => readonly Row[]; doFetch: HeadFetch; log: Pick<Log, "info" | "warn"> }): Promise<Row[]> {
  if (!options.asked) return [];
  const pictures = options.load();
  const hashes = [...new Set(pictures.map((picture) => picture.sha256))];
  const held = new Set<string>();
  for (let at = 0; at < hashes.length; at += AT_ONCE) {
    const batch = hashes.slice(at, at + AT_ONCE);
    const answers = await Promise.all(batch.map((hash) => holds(options.doFetch, hash)));
    batch.forEach((hash, index) => {
      if (answers[index]) held.add(hash);
    });
  }
  const rows = pictures.filter((picture) => held.has(picture.sha256));
  const left = hashes.length - held.size;
  if (left > 0) options.log.warn(`${left} of ${hashes.length} fan-made picture file${hashes.length === 1 ? " is" : "s are"} not on ${SITE}, so ${left === 1 ? "it is" : "they are"} not offered: run pnpm webapp fan-made push first`);
  options.log.info(`${rows.length} fan-made picture row${rows.length === 1 ? "" : "s"} written to the download list`);
  return [...rows];
}
