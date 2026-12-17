// The pure part of `pnpm webapp language push` (language.ts): which prepared pictures the bucket lacks, which the prepared folder lacks, and the check that a body is the file its name says.
// Pure, so language-push.test.ts runs it.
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

/** The files of the plan that the prepared folder lacks (`held` says whether it has a file under a SHA-256): the push cannot go on while there is one. */
export const unprepared = (all: readonly LanguagePush[], held: (code: LanguageCode, sha256: string) => boolean): LanguagePush[] => all.filter((push) => !held(push.code, push.row.sha256));

/** The message of a push whose lists name files the prepared folder lacks. */
export const unpreparedMessage = (missing: readonly LanguagePush[]): string =>
  `${missing.length} listed language pictures are not in .cache/language-prepared (${missing[0]?.key}): run pnpm assets language first, then push again`;

/** Throws unless `body` is the file its name says: the bucket's key is its hash, and an object under a hash it does not have would be answered as that picture. */
export function checkedLanguageBody(push: LanguagePush, body: Uint8Array): void {
  const hash = sha256(body);
  if (hash !== push.row.sha256) throw new Error(`${push.key} has sha256 ${hash} in .cache/language-prepared: run pnpm assets language again`);
}
