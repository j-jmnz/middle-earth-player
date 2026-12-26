// The fan-made pictures a phone or desktop build can download (docs/architecture.md, Fan-made pictures on the phone and the desktop). Only a full build bundles them (pack-full.ts); the pack writes their rows (key, publisher,
// SHA-256, size and pixels) into src/screens/images/fan-made/list.ts, which the app reads to offer and verify a download. The rows come from the same plan the web app's list of files does
// (scripts/webapp/fan-made-pictures.ts). A plain pack writes the empty list and reads no picture and no network; the release's assets job asks for the rows (`PACK_FAN_MADE=1`, docs/development.md, Fan-made
// pictures in a build) and each row is kept only when the production store holds its file (the bucket the site serves from, or the site itself: `FanMadeStore`), so a release never offers a
// Download that always fails. The asset mirror holds no fan-made file and the runner's cache is empty, so a file `.cache/pictures` lacks is first taken from that store (`fillCache`). Pure over its
// inputs, so pack-fan-made.test.ts runs it.
import { writeFileSync } from "node:fs";

import { sha256 } from "../data/sources/fetch.ts";

import type { Log } from "../log.ts";
import type { FanMadePicture, KnownFile } from "../webapp/fan-made-pictures.ts";

export type Row = Pick<FanMadePicture, "key" | "publisher" | "sha256" | "size" | "width" | "height">;

/** The environment variable that asks the pack for the rows; the release workflow sets it on the assets job. */
export const ASK_VARIABLE = "PACK_FAN_MADE";

/** The site the apps ask (src/screens/images/fan-made/files.ts, `FAN_MADE_SITE`; the script does not import src/, so the test holds the two equal). */
export const SITE = "https://ringsplayer.app";

/** The part of `fetch` this uses: a HEAD that never follows a redirect, ended by a timeout. */
export type HeadFetch = (url: string, init: { method: "HEAD"; redirect: "error"; signal: AbortSignal }) => Promise<{ status: number }>;

/** The part of `fetch` `siteStore` uses for a file: a GET that never follows a redirect, ended by a timeout. */
export type GetFetch = (url: string, init: { method: "GET"; redirect: "error"; signal: AbortSignal }) => Promise<{ status: number; arrayBuffer(): Promise<ArrayBuffer> }>;

const AT_ONCE = 8;
const TIMEOUT_MS = 20_000;

/** The source of list.ts for these pictures: one row a line, in the plan's order, with no `require` of any file. */
export function listSource(pictures: readonly Row[]): string {
  const rows = pictures.map((picture) => `  { key: ${JSON.stringify(picture.key)}, publisher: ${JSON.stringify(picture.publisher)}, sha256: ${JSON.stringify(picture.sha256)}, size: ${picture.size}, width: ${picture.width}, height: ${picture.height} },`);
  const body = rows.length > 0 ? `\n${rows.join("\n")}\n` : "";
  return `import type { FanMadeFile } from "./files";\n\n// Leave this array empty in git. scripts/build/pack-scans.ts replaces it in a release's assets job with the fan-made pictures the site holds (rows only: a full build bundles them and keeps this empty, scripts/build/pack-full.ts).\nexport const FAN_MADE_FILES: readonly FanMadeFile[] = [${body}];\n`;
}

export function writeFanMadeList(listPath: string, pictures: readonly Row[]): void {
  writeFileSync(listPath, listSource(pictures));
}

/** The source of bundled.ts, which says whether the build's scan map holds the fan-made pictures: true only in a full build (pack-full.ts); every plain pack writes the committed false. */
export function bundledSource(bundled: boolean): string {
  return `// Leave this false in git. scripts/build/pack-full.ts sets it to true for a full build (docs/releasing.md, Full builds), whose scan map holds the fan-made pictures: nothing of theirs is left to download.\nexport const FAN_MADE_BUNDLED: boolean = ${bundled};\n`;
}

export function writeBundled(bundledPath: string, bundled: boolean): void {
  writeFileSync(bundledPath, bundledSource(bundled));
}

/**
 * Where a release's pack finds the fan-made files and asks which are held: the production bucket when the job has the Cloudflare secrets (scripts/webapp/fan-made-data.ts, `releaseStore`), so a
 * release lists the pushed pictures before its own web deploy makes the site serve them; else the site. `get` gives a file's bytes or null when the store lacks it, `holds` says whether it has it;
 * both throw on any other answer. `known` gives the files the store's manifest names, by SHA-256 (the bucket's `files.json`, which `pnpm webapp fan-made push` writes last): the pack reads none
 * of them and counts each as held. The site has no manifest.
 */
export type FanMadeStore = {
  name: string;
  get: (hash: string) => Promise<Uint8Array | null>;
  holds: (hash: string) => Promise<boolean>;
  /** True for the production bucket itself: a file it lacks was never pushed, so a release must not go on without it. The site is not complete (it may lag a deploy). */
  complete?: boolean;
  known?: () => Promise<ReadonlyMap<string, KnownFile>>;
};

const unanswered = (hash: string, error: unknown) =>
  new Error(`The site could not be asked for ${hash} (${error instanceof Error ? error.message : "no answer"}). A release must not ship without its fan-made pictures by accident: run the pack again when ${SITE} answers`);

/** The site's answer to one request: 200 held, 404 or 410 not; anything else, or no answer, stops the pack. */
async function ask<A extends { status: number }>(doFetch: () => Promise<A>, hash: string): Promise<A | null> {
  let answer: A;
  try {
    answer = await doFetch();
  } catch (error: unknown) {
    throw unanswered(hash, error);
  }
  if (answer.status === 404 || answer.status === 410) return null;
  if (answer.status !== 200) throw new Error(`${SITE}/fan-made/${hash} answered ${answer.status}, which is neither a held file (200) nor a missing one (404). Run the pack again when ${SITE} answers`);
  return answer;
}

/** The site as a store: a GET for a file's bytes, a HEAD for whether it holds it. Neither follows a redirect, and each ends after a timeout. */
export function siteStore(getFetch: GetFetch, headFetch: HeadFetch): FanMadeStore {
  const url = (hash: string) => `${SITE}/fan-made/${hash}`;
  return {
    name: SITE,
    get: async (hash) => {
      const answer = await ask(() => getFetch(url(hash), { method: "GET", redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS) }), hash);
      if (!answer) return null;
      try {
        return new Uint8Array(await answer.arrayBuffer());
      } catch (error: unknown) {
        throw unanswered(hash, error);
      }
    },
    holds: async (hash) => (await ask(() => headFetch(url(hash), { method: "HEAD", redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS) }), hash)) !== null,
  };
}

/**
 * Takes each pinned file the cache lacks at its pin from the store, which keeps a file under its SHA-256, checks it against its pin and writes it to the cache, so the plan can read its size and
 * pixels. Each file is asked once. Returns the hashes the store lacks: the pack's plan leaves them out (`skipMissing`) and `reportAbsent` then fails the pack when the store is the bucket, or warns when it is the site, the web build takes them from their source (scripts/webapp/fan-made-data.ts).
 */
export async function fillCache(options: {
  pins: readonly { sha256: string; file: string }[];
  cached: (file: string, hash: string) => boolean;
  write: (file: string, body: Uint8Array) => void;
  store: Pick<FanMadeStore, "name" | "get">;
  log: Pick<Log, "info" | "warn">;
}): Promise<string[]> {
  const byHash = new Map<string, string>();
  for (const pin of options.pins) if (!byHash.has(pin.sha256) && !options.cached(pin.file, pin.sha256)) byHash.set(pin.sha256, pin.file);
  const wanted = [...byHash];
  const absent: string[] = [];
  for (let at = 0; at < wanted.length; at += AT_ONCE) {
    const batch = wanted.slice(at, at + AT_ONCE);
    const bodies = await Promise.all(batch.map(([hash]) => options.store.get(hash)));
    batch.forEach(([hash, file], index) => {
      const body = bodies[index];
      if (!body) {
        absent.push(hash);
        return;
      }
      if (sha256(body) !== hash) throw new Error(`${options.store.name} gave a file for ${hash} that is not at that pin: run pnpm webapp fan-made push again`);
      options.write(file, body);
    });
  }
  const taken = wanted.length - absent.length;
  if (wanted.length > 0) options.log.info(`${taken} fan-made picture file${taken === 1 ? "" : "s"} taken from ${options.store.name} into .cache/pictures`);
  return absent;
}

/**
 * The rows the pack writes. Not asked: none, and `load` and the store are not touched. Asked: the plan's pictures that the store holds, each file asked once; the ones it lacks fail the pack when the store is the bucket and are left out with one
 * warning that counts them when it is the site (`reportAbsent`). A network failure throws.
 */
export async function fanMadeRows(options: { asked: boolean; load: () => readonly Row[] | Promise<readonly Row[]>; store: Pick<FanMadeStore, "name" | "holds" | "complete">; log: Pick<Log, "info" | "warn"> }): Promise<Row[]> {
  if (!options.asked) return [];
  const pictures = await options.load();
  const hashes = [...new Set(pictures.map((picture) => picture.sha256))];
  const held = new Set<string>();
  for (let at = 0; at < hashes.length; at += AT_ONCE) {
    const batch = hashes.slice(at, at + AT_ONCE);
    const answers = await Promise.all(batch.map((hash) => options.store.holds(hash)));
    batch.forEach((hash, index) => {
      if (answers[index]) held.add(hash);
    });
  }
  const rows = pictures.filter((picture) => held.has(picture.sha256));
  reportAbsent(hashes.filter((hash) => !held.has(hash)), options.store, options.log);
  options.log.info(`${rows.length} fan-made picture row${rows.length === 1 ? "" : "s"} written to the download list`);
  return [...rows];
}

/**
 * What a release's pack does with the pinned files neither the cache nor the store holds. From the bucket itself (`complete`) it stops: the push was not run for them, and a release that goes on would
 * list no Download for those pictures (the Hobbit's pictures shipped like that). From the site it leaves them out with one warning, as the site may lag its own deploy.
 */
export function reportAbsent(absent: readonly string[], store: Pick<FanMadeStore, "name" | "complete">, log: Pick<Log, "warn">): void {
  if (absent.length === 0) return;
  const count = `${absent.length} fan-made picture file${absent.length === 1 ? " is" : "s are"} neither in .cache/pictures nor in ${store.name}`;
  if (store.complete) throw new Error(`${count}: run pnpm webapp fan-made push --target production before this release, or its apps list no Download for ${absent.length === 1 ? "that picture" : "those pictures"}`);
  log.warn(`${count}, so ${absent.length === 1 ? "it is" : "they are"} not offered: run pnpm webapp fan-made push first`);
}
