// The pure part of `pnpm webapp language push` (language.ts): which prepared pictures the bucket lacks, which the prepared folder lacks, the check that a body is the file its name says, and the
// manifest of each language (`es/files.json`), which the push writes last and a release's pack reads (language-data.ts). Pure, so language-push.test.ts runs it.
import type { PreparedFile } from "../../src/screens/images/language/files.ts";
import { languageKey, type LanguageCode } from "../../webapp/language.ts";
import { sha256 } from "../data/sources/fetch.ts";

/** One file to store: the picture's row, its language and the key it has in the bucket. */
export type LanguagePush = { code: LanguageCode; row: PreparedFile; key: string };

/** The rows of a language as pushes, each file once (two cards may share a prepared file: the bucket's key is its hash), in the list's order. */
export function pushes(code: LanguageCode, rows: readonly PreparedFile[]): LanguagePush[] {
  const seen = new Set<string>();
  return rows.flatMap((row) => (seen.has(row.sha256) ? [] : (seen.add(row.sha256), [{ code, row, key: languageKey(code, row.sha256) }])));
}

/** What to store and what the bucket holds already, in the list's order. `has` says whether the bucket has an object under a key (`null`: not asked, so every file is listed). */
export function languagePlan(all: readonly LanguagePush[], has: ((key: string) => boolean) | null): { store: LanguagePush[]; present: LanguagePush[] } {
  const store: LanguagePush[] = [];
  const present: LanguagePush[] = [];
  for (const push of all) (has?.(push.key) ? present : store).push(push);
  return { store, present };
}

/**
 * The files of the plan that neither the prepared folder holds (`held` says whether it has a file under a SHA-256) nor the bucket (`has`, null when not asked): the push cannot go on while there is
 * one. A partial preparation lists the manifest's other rows (scripts/build/pack-language-partial.ts), whose files are in the bucket and not here.
 */
export const unprepared = (all: readonly LanguagePush[], held: (code: LanguageCode, sha256: string) => boolean, has: ((key: string) => boolean) | null = null): LanguagePush[] =>
  all.filter((push) => !held(push.code, push.row.sha256) && !has?.(push.key));

/** The message of a push whose lists name files the prepared folder lacks. */
export const unpreparedMessage = (missing: readonly LanguagePush[]): string =>
  `${missing.length} listed language pictures are not in .cache/language-prepared and not known to be in the bucket (${missing[0]?.key}): run pnpm assets language first, then push again`;

/** The keys of the bucket's manifest that `next` does not list: writing `next` over it would take those pictures from the players. */
export const lostRows = (current: readonly PreparedFile[] | null, next: readonly PreparedFile[]): string[] => {
  const keys = new Set(next.map((row) => row.key));
  return (current ?? []).map((row) => row.key).filter((key) => !keys.has(key));
};

/**
 * Reads the manifest of each language the push would write and throws when a row of it would be lost, unless the run says to drop rows. A language with no row is not written, so not read. A read
 * that fails throws, so a manifest that cannot be read is never written over.
 */
export async function checkManifests(rows: Record<LanguageCode, readonly PreparedFile[]>, read: (code: LanguageCode) => Promise<PreparedFile[] | null>, dropRows: boolean): Promise<void> {
  for (const code of Object.keys(rows) as LanguageCode[]) {
    if (rows[code].length === 0) continue;
    const lost = lostRows(await read(code), rows[code]);
    if (lost.length > 0 && !dropRows) {
      throw new Error(`the lists lack ${lost.length} picture${lost.length === 1 ? "" : "s"} that ${manifestKey(code)} in the bucket names (${lost.slice(0, 5).join(", ")}): prepare them too (pnpm assets language), or give --drop-rows to take them away from the players`);
    }
  }
}

/** Throws unless `body` is the file its name says: the bucket's key is its hash, and an object under a hash it does not have would be answered as that picture. */
export function checkedLanguageBody(push: LanguagePush, body: Uint8Array): void {
  const hash = sha256(body);
  if (hash !== push.row.sha256) throw new Error(`${push.key} has sha256 ${hash} in .cache/language-prepared: run pnpm assets language again`);
}

/** The bucket key of a language's manifest: the rows of every picture the push confirmed the bucket holds. It is no 64-hex name, so the Worker never answers it (webapp/language.ts, `languageRequest`). */
export const manifestKey = (code: LanguageCode): string => `${code}/files.json`;

/** The body of a manifest: the rows as the pack's list takes them, in the list's order. */
export const manifestBody = (rows: readonly PreparedFile[]): string => `${JSON.stringify(rows, null, 1)}\n`;

const isRow = (value: unknown): value is PreparedFile => {
  const row = value as Record<string, unknown> | null;
  return typeof row === "object" && row !== null && typeof row["key"] === "string" && typeof row["sha256"] === "string" && /^[0-9a-f]{64}$/.test(row["sha256"]) && ["size", "width", "height"].every((name) => typeof row[name] === "number");
};

/** The rows of a manifest body; throws on any body that is not a list of rows, so a damaged manifest never reads as an empty one. */
export function parseManifest(text: string, name: string): PreparedFile[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(`${name} is not JSON: run pnpm webapp language push again`);
  }
  if (!Array.isArray(parsed) || !parsed.every(isRow)) throw new Error(`${name} is not a list of picture rows: run pnpm webapp language push again`);
  return parsed;
}

/** What the push does around the bucket. `put` stores one file and throws when it cannot; `putManifest` stores a language's manifest. */
export type PushIo = { has: ((key: string) => boolean) | null; put: (push: LanguagePush) => void; putManifest: (code: LanguageCode, body: string) => void };

/**
 * Stores each file the bucket lacks, then, only when every one of them is held, writes each language's manifest. A file that fails to store throws before any manifest is written, so a manifest never
 * names a picture the bucket lacks. A language with no row gets no manifest.
 */
export function pushLanguages(rows: Record<LanguageCode, readonly PreparedFile[]>, io: PushIo): { stored: number; present: number } {
  const all = (Object.keys(rows) as LanguageCode[]).flatMap((code) => pushes(code, rows[code]));
  const { store, present } = languagePlan(all, io.has);
  for (const push of store) io.put(push);
  for (const code of Object.keys(rows) as LanguageCode[]) if (rows[code].length > 0) io.putManifest(code, manifestBody(rows[code]));
  return { stored: store.length, present: present.length };
}
