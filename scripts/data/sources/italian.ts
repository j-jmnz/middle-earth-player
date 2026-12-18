import path from "node:path";

import type { Card } from "../../../src/catalog/card-facts.ts";
import { ITALIAN_BUCKET, type ItalianFile } from "../../../src/screens/images/language/files.ts";
import { bytes, createLog, type Log } from "../../log.ts";
import { loadCards } from "../load-cards.ts";
import { combinedPin, fetchBytes, HttpError, sha256, writeRaw, type SourceRecord } from "./fetch.ts";

// The Italian community's card pictures (docs/architecture.md, Language pictures on every platform). The bucket lists nothing, so each address is built from data/cards: the file is
// `<folder>/<code>.jpg`, the folder being the code without its last three digits (`01/01001.jpg`, `100/100158.jpg`); a card with a side B is `<code>A.jpg` and `<code>B.jpg` and has no
// `<code>.jpg`. A 403 or 404 is a card not uploaded yet. Each body is read to hash it and measure it, and kept nowhere: nothing goes to .cache or the mirror. The app downloads a
// picture only when the player asks (opt-in). The rows are written to data/raw/italian/files.json; pnpm data build turns them into src/screens/images/language/it.ts.
export const ITALIAN_SITE = ITALIAN_BUCKET;
// MotKA was never printed in Italian.
export const ITALIAN_SKIPPED_PACKS: readonly string[] = ["MotKA"];
const CONCURRENCY = 4;

export type ItalianAddress = { key: string; path: string };

/** The bucket path of a card's file: the folder is the code without its last three digits. */
export const italianPath = (code: string, side: "A" | "B" | null): string => `${code.slice(0, -3)}/${code}${side ?? ""}.jpg`;

/** Every address a card can have: side A is `<code>`, side B `<code>.B`; a two-sided card has `<code>A.jpg` and `<code>B.jpg`, a one-sided one `<code>.jpg`. */
export function italianAddresses(cards: readonly Pick<Card, "code" | "back" | "printings" | "origin">[]): ItalianAddress[] {
  const out: ItalianAddress[] = [];
  for (const card of cards) {
    if (card.origin !== undefined || card.printings.some((printing) => ITALIAN_SKIPPED_PACKS.includes(printing.pack))) continue;
    if (card.back === null) out.push({ key: card.code, path: italianPath(card.code, null) });
    else out.push({ key: card.code, path: italianPath(card.code, "A") }, { key: `${card.code}.B`, path: italianPath(card.code, "B") });
  }
  return out.sort((left, right) => left.path.localeCompare(right.path));
}

/** The width and height a JPEG's first frame header gives; throws on anything else. */
export function jpegSize(body: Uint8Array): { width: number; height: number } {
  const view = new DataView(body.buffer, body.byteOffset, body.byteLength);
  if (body.length < 4 || view.getUint16(0) !== 0xffd8) throw new Error("not a JPEG");
  let at = 2;
  while (at + 9 < body.length) {
    if (body[at] !== 0xff) break;
    const marker = body[at + 1] ?? 0;
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) return { height: view.getUint16(at + 5), width: view.getUint16(at + 7) };
    at += 2 + view.getUint16(at + 2);
  }
  throw new Error("no frame header in the JPEG");
}

/** The row of a fetched body. */
export function italianRow(address: ItalianAddress, body: Uint8Array): ItalianFile {
  const size = jpegSize(body);
  return { key: address.key, path: address.path, sha256: sha256(body), size: body.byteLength, width: size.width, height: size.height };
}

/** The text of data/raw/italian/files.json: the rows, sorted by key. */
export const renderItalianRaw = (rows: readonly ItalianFile[]): string => `${JSON.stringify({ bucket: ITALIAN_BUCKET, files: [...rows].sort((a, b) => a.key.localeCompare(b.key)) }, null, 2)}\n`;

const notUploaded = (error: unknown): boolean => error instanceof HttpError && (error.status === 403 || error.status === 404);

export async function syncItalian(log: Log = createLog("italian")): Promise<SourceRecord> {
  const addresses = italianAddresses(loadCards());
  log.info(`${addresses.length} addresses to ask`);
  const rows: ItalianFile[] = [];
  let missing = 0;
  let next = 0;
  let total = 0;
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (next < addresses.length) {
        const address = addresses[next++];
        if (!address) continue;
        try {
          const body = await fetchBytes(`${ITALIAN_BUCKET}/${address.path}`, 60_000, log);
          rows.push(italianRow(address, body));
          total += body.byteLength;
        } catch (error) {
          if (!notUploaded(error)) throw error;
          missing += 1;
        }
      }
    }),
  );
  log.info(`${rows.length} pictures held (${bytes(total)}), ${missing} not uploaded yet`);
  const file = writeRaw("italian/files.json", ITALIAN_BUCKET, renderItalianRaw(rows));
  return { id: "italian", site: ITALIAN_SITE, pin: { kind: "sha256", value: combinedPin([file]) }, fetchedAt: new Date().toISOString(), files: [file] };
}

export const ITALIAN_RAW = path.join("italian", "files.json");
