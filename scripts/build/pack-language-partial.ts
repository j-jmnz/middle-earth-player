// `pnpm assets language --only <source>` and `--codes <code,...>` (docs/development.md, Fan-made pictures in a build): prepare only those pictures and keep every other row of the production manifest,
// so a machine that holds some originals can push them and lose none. The push holds the same rule against the bucket it writes to (scripts/webapp/language-push.ts, `lostRows`). Pure over its
// arguments, so pack-language.test.ts runs it.
import type { PreparedFile } from "../../src/screens/images/language/files.ts";
import type { LanguageCode } from "../../webapp/language.ts";
import { parseArgs } from "../cli-args.ts";
import { keyOf, readLanguageRows, type LanguageFile, type LanguageRowsSource, type LanguageSource } from "../data/sources/language-pictures.ts";
import type { Log } from "../log.ts";
import { manifestHash } from "../webapp/language-push.ts";

/** The SHA-256 of the production manifest each language's rows were taken from, as the push compares it (scripts/webapp/language-push.ts, `manifestHash`). */
export type PreparedFrom = Partial<Record<LanguageCode, string>>;

/** What a partial preparation takes: the pictures of one source, of some cards, or both. */
export type Only = { source?: LanguageRowsSource; codes?: readonly string[] };

const USAGE = "Usage: pnpm assets language [--only spanish|alep-spanish|spanish-hd|german] [--codes <code,code,...>]";
const SOURCES: readonly LanguageRowsSource[] = ["spanish", "alep-spanish", "spanish-hd", "german"];

/** What `pnpm assets language` was asked to prepare, or null for every picture; a misspelt flag or source throws, so it never prepares everything by mistake. */
export function languageArguments(argv: readonly string[]): Only | null {
  const parsed = parseArgs(argv, USAGE, { flags: ["optional"], spaced: ["only", "codes"] });
  if (parsed.help || parsed.positional.length > 0) throw new Error(USAGE);
  const source = parsed.flags.get("only");
  const codes = parsed.flags.get("codes")?.split(",").map((code) => code.trim()).filter(Boolean);
  if (parsed.flags.has("only") && !SOURCES.includes(source as LanguageRowsSource)) throw new Error(USAGE);
  if (parsed.flags.has("codes") && !codes?.length) throw new Error(USAGE);
  if (source === undefined && codes === undefined) return null;
  return { ...(source === undefined ? {} : { source: source as LanguageRowsSource }), ...(codes === undefined ? {} : { codes }) };
}

/** The rows of `rows` that `only` names: a source's own (`spanish` and `alep-spanish` without the cards a larger scan replaced), and the cards by code, both sides. */
export function onlyRows(rows: readonly LanguageFile[], only: Only, keysOf: (source: LanguageRowsSource) => ReadonlySet<string> = (source) => new Set(readLanguageRows(source).map(keyOf))): LanguageFile[] {
  const { source, codes } = only;
  const keys = source === undefined || source === "spanish-hd" ? null : keysOf(source);
  const ofSource = (row: LanguageFile) => source === undefined || (source === "spanish-hd" ? row.from === source : row.from === undefined && keys?.has(keyOf(row)) === true);
  return rows.filter((row) => (codes === undefined || codes.includes(row.code)) && ofSource(row));
}

/** The manifest's rows with each newly prepared one in its place, in key order: no row of the manifest is left out. */
export function mergeRows(kept: readonly PreparedFile[], prepared: readonly PreparedFile[]): PreparedFile[] {
  const byKey = new Map(kept.map((row) => [row.key, row]));
  for (const row of prepared) byKey.set(row.key, row);
  return [...byKey.values()].sort((a, b) => a.key.localeCompare(b.key));
}

export type PartialOptions = {
  only: Only;
  /** The production manifests (scripts/webapp/language-data.ts); null without the Cloudflare variables. */
  read: ((code: LanguageCode) => Promise<PreparedFile[] | null>) | null;
  bucket: string;
  languages: readonly { language: LanguageSource; code: LanguageCode }[];
  rowsOf: (language: LanguageSource) => LanguageFile[];
  keysOf?: Parameters<typeof onlyRows>[2];
  /** No row of either language. */
  empty: Record<LanguageSource, PreparedFile[]>;
  prepare: (language: LanguageSource, rows: readonly LanguageFile[]) => Promise<PreparedFile[]>;
  log: Pick<Log, "info">;
};

/**
 * The rows of a partial preparation: for each language with a picture `only` names, the production manifest's rows with the prepared ones in their places. The other language gets no row, so a push
 * leaves its manifest as it is. No reader or no manifest stops the run: without the manifest's rows a push would take the others away.
 */
export async function preparePartial(options: PartialOptions): Promise<{ rows: Record<LanguageSource, PreparedFile[]>; from: PreparedFrom }> {
  const chosen = options.languages.map((language) => ({ ...language, rows: onlyRows(options.rowsOf(language.language), options.only, options.keysOf) })).filter(({ rows }) => rows.length > 0);
  if (chosen.length === 0) throw new Error("no picture is named by --only and --codes");
  const named = new Set(chosen.flatMap(({ rows }) => rows.map((row) => row.code)));
  const unknown = options.only.codes?.filter((code) => !named.has(code)) ?? [];
  if (unknown.length > 0) throw new Error(`no picture of ${unknown.join(", ")} is named by --only and --codes`);
  if (!options.read) throw new Error("--only and --codes keep the rows of the production manifest, which needs CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID");
  const result = { ...options.empty };
  const from: PreparedFrom = {};
  for (const { language, code, rows } of chosen) {
    const kept = await options.read(code);
    if (!kept?.length) throw new Error(`${options.bucket}/${code}/files.json is not there or lists nothing, so there are no rows to keep: run pnpm assets language with no --only and no --codes`);
    const prepared = await options.prepare(language, rows);
    result[language] = mergeRows(kept, prepared);
    from[code] = manifestHash(kept);
    const held = new Set(kept.map((row) => row.key));
    const added = prepared.filter((row) => !held.has(row.key)).length;
    options.log.info(`${language}: ${result[language].length} rows, ${result[language].length - prepared.length} kept from ${options.bucket}, ${prepared.length - added} replaced, ${added} added`);
  }
  return { rows: result, from };
}
