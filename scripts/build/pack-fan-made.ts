// The fan-made pictures a phone or desktop build can download (docs/architecture.md, Fan-made pictures on the phone and the desktop). No build bundles one (pack-origin.ts); the pack writes their rows (key, publisher,
// SHA-256, size and pixels) into src/screens/images/fan-made/list.ts, which the app reads to offer and verify a download. The rows come from the same plan the web app's list of files does
// (scripts/webapp/fan-made-pictures.ts). A plain pack writes the empty list and reads no picture and no network; the release's assets job asks for the rows (`PACK_FAN_MADE=1`, docs/development.md, Fan-made
// pictures in a build) and each row is kept only when the production site holds its file, so a release never offers a Download that always fails. The asset mirror holds no fan-made file and the
// runner's cache is empty, so a file `.cache/pictures` lacks is first taken from the site itself (`fetchFromSite`). Pure over its inputs, so pack-fan-made.test.ts runs it.
import { writeFileSync } from "node:fs";

import { sha256 } from "../data/sources/fetch.ts";

import type { Log } from "../log.ts";
import type { FanMadePicture } from "../webapp/fan-made-pictures.ts";

export type Row = Pick<FanMadePicture, "key" | "publisher" | "sha256" | "size" | "width" | "height">;

/** The environment variable that asks the pack for the rows; the release workflow sets it on the assets job. */
export const ASK_VARIABLE = "PACK_FAN_MADE";

/** The site the apps ask (src/screens/images/fan-made/files.ts, `FAN_MADE_SITE`; the script does not import src/, so the test holds the two equal). */
export const SITE = "https://ringsplayer.app";

/** The part of `fetch` this uses: a HEAD that never follows a redirect, ended by a timeout. */
export type HeadFetch = (url: string, init: { method: "HEAD"; redirect: "error"; signal: AbortSignal }) => Promise<{ status: number }>;

/** The part of `fetch` `fetchFromSite` uses: a GET that never follows a redirect, ended by a timeout. */
export type GetFetch = (url: string, init: { method: "GET"; redirect: "error"; signal: AbortSignal }) => Promise<{ status: number; arrayBuffer(): Promise<ArrayBuffer> }>;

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

/** What the site answers for one file: its bytes (checked against the pin), or null when it does not hold it. Anything else, or no answer, stops the pack. */
async function download(doFetch: GetFetch, hash: string): Promise<Uint8Array | null> {
  const url = `${SITE}/fan-made/${hash}`;
  const unanswered = (error: unknown) =>
    new Error(`The site could not be asked for ${hash} (${error instanceof Error ? error.message : "no answer"}). A release must not ship without its fan-made pictures by accident: run the pack again when ${SITE} answers`);
  let answer: Awaited<ReturnType<GetFetch>>;
  try {
    answer = await doFetch(url, { method: "GET", redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (error: unknown) {
    throw unanswered(error);
  }
  if (answer.status === 404 || answer.status === 410) return null;
  if (answer.status !== 200) throw new Error(`${url} answered ${answer.status}, which is neither a held file (200) nor a missing one (404). Run the pack again when ${SITE} answers`);
  let body: Uint8Array;
  try {
    body = new Uint8Array(await answer.arrayBuffer());
  } catch (error: unknown) {
    throw unanswered(error);
  }
  if (sha256(body) !== hash) throw new Error(`${url} answered a file that is not at its pin (${hash}): run pnpm webapp fan-made push again`);
  return body;
}

/**
 * Takes each pinned file the cache lacks at its pin from the site, which stores a file under its SHA-256, and writes it to the cache, so the plan can read its size and pixels. A file the site
 * does not hold stays missing: the pack's plan leaves it out (`skipMissing`) with one warning that counts those, and the web build takes it from its source (`warnMissing: false`,
 * scripts/webapp/fan-made-data.ts). Each file is asked once. Returns the hashes still missing. A network failure throws.
 */
export async function fetchFromSite(options: {
  pins: readonly { sha256: string; file: string }[];
  cached: (file: string, hash: string) => boolean;
  write: (file: string, body: Uint8Array) => void;
  doFetch: GetFetch;
  log: Pick<Log, "info" | "warn">;
  warnMissing?: boolean;
}): Promise<string[]> {
  const byHash = new Map<string, string>();
  for (const pin of options.pins) if (!byHash.has(pin.sha256) && !options.cached(pin.file, pin.sha256)) byHash.set(pin.sha256, pin.file);
  const wanted = [...byHash];
  const absent: string[] = [];
  for (let at = 0; at < wanted.length; at += AT_ONCE) {
    const batch = wanted.slice(at, at + AT_ONCE);
    const bodies = await Promise.all(batch.map(([hash]) => download(options.doFetch, hash)));
    batch.forEach(([hash, file], index) => {
      const body = bodies[index];
      if (body) options.write(file, body);
      else absent.push(hash);
    });
  }
  const missing = absent.length;
  if (wanted.length > 0) options.log.info(`${wanted.length - missing} fan-made picture file${wanted.length - missing === 1 ? "" : "s"} taken from ${SITE} into .cache/pictures`);
  if (missing > 0 && options.warnMissing !== false) options.log.warn(`${missing} fan-made picture file${missing === 1 ? " is" : "s are"} neither in .cache/pictures nor on ${SITE}, so ${missing === 1 ? "it is" : "they are"} not offered: run pnpm webapp fan-made push first`);
  return absent;
}

/**
 * The rows the pack writes. Not asked: none, and `load` and the network are not touched. Asked: the plan's pictures that the site holds, each file asked once; the ones it lacks are left out with one warning
 * that counts them. A network failure throws.
 */
export async function fanMadeRows(options: { asked: boolean; load: () => readonly Row[] | Promise<readonly Row[]>; doFetch: HeadFetch; log: Pick<Log, "info" | "warn"> }): Promise<Row[]> {
  if (!options.asked) return [];
  const pictures = await options.load();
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
