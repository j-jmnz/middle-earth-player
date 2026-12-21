// The pure part of `pnpm webapp fan-made push` (fan-made.ts): which pictures the bucket lacks, the check that a body is the pinned file, and the bucket's manifest (`files.json`), which the push
// writes last and a release's pack reads in place of the pictures (fan-made-data.ts, `releaseStore`). Pure, so fan-made-push.test.ts runs it.
import { sha256 } from "../data/sources/fetch.ts";
import type { FanMadePicture, KnownFile } from "./fan-made-pictures.ts";

/** One row of the manifest: a picture the push confirmed the bucket holds, without its name in the pusher's cache. */
export type FanMadeRow = Omit<FanMadePicture, "file">;

/** The bucket key of the manifest. It is no 64-hex name, so the Worker never answers it (webapp/fan-made.ts, `fanMadeHash`). */
export const MANIFEST_KEY = "files.json";

/** The body of the manifest: a row for each picture of the push's plan, in the plan's order. */
export const manifestBody = (pictures: readonly FanMadePicture[]): string => `${JSON.stringify(pictures.map(({ file: _file, ...row }) => row), null, 1)}\n`;

const isRow = (value: unknown): value is FanMadeRow => {
  const row = value as Record<string, unknown> | null;
  if (typeof row !== "object" || row === null) return false;
  const numbers = ["size", "width", "height"].every((name) => typeof row[name] === "number" && Number.isInteger(row[name]) && (row[name] as number) > 0);
  return typeof row["key"] === "string" && typeof row["publisher"] === "string" && typeof row["sha256"] === "string" && /^[0-9a-f]{64}$/.test(row["sha256"]) && numbers && (row["type"] === "image/png" || row["type"] === "image/jpeg");
};

/** The rows of a manifest body; throws on any body that is not a list of rows, so a damaged manifest never reads as an empty one. */
export function parseManifest(text: string, name: string): FanMadeRow[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(`${name} is not JSON: run pnpm webapp fan-made push again`);
  }
  if (!Array.isArray(parsed) || !parsed.every(isRow)) throw new Error(`${name} is not a list of picture rows: run pnpm webapp fan-made push again`);
  return parsed;
}

/** The size, pixels and type of each file the rows name, by SHA-256: what `planFanMade` takes in place of a read of the file (`known`). */
export const knownFiles = (rows: readonly (Pick<FanMadeRow, "sha256"> & KnownFile)[]): Map<string, KnownFile> =>
  new Map(rows.map((row) => [row.sha256, { size: row.size, width: row.width, height: row.height, type: row.type }]));

/** What to store and what the bucket holds already, in the plan's order. `has` says whether the bucket has an object under a SHA-256 (`null`: not asked, so every picture is listed). */
export function pushPlan(pictures: readonly FanMadePicture[], has: ((sha256: string) => boolean) | null): { store: FanMadePicture[]; present: FanMadePicture[] } {
  const store: FanMadePicture[] = [];
  const present: FanMadePicture[] = [];
  for (const picture of pictures) (has?.(picture.sha256) ? present : store).push(picture);
  return { store, present };
}

/** Throws unless `body` is the pinned file: the bucket's key is its hash, and an object under a hash it does not have would be answered as that picture. */
export function checkedBody(picture: Pick<FanMadePicture, "key" | "sha256" | "file">, body: Uint8Array): void {
  const hash = sha256(body);
  if (hash !== picture.sha256) throw new Error(`${picture.file} (${picture.key}) has sha256 ${hash}, pinned ${picture.sha256}: run pnpm data sync and build again`);
}
