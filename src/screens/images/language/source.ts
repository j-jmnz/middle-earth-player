// The picture lists this build reads (docs/architecture.md, Web app): the generated rows (it.ts for Italian; es.ts and de.ts for Spanish and German, which the pack writes in a release only). The web app's smoke
// (scripts/checks/webapp-smoke-italian.ts, webapp-smoke-language.ts) has no real server to hash, so a page on this machine's own loopback address (127.0.0.1 or localhost) may carry its own rows: Italian in
// `__ITALIAN_FILES__`, Spanish and German in `__LANGUAGE_FILES__` (`{ es: rows, de: rows }`), set before the app loads. The deployed site, the phone and the desktop never read them, and the address asked stays
// the one `addressOf` gives in every case (the smoke answers it from the browser's routes).
import { webAppBuild } from "../../nav/webapp";
import { GERMAN_FILES } from "./de";
import { SPANISH_FILES } from "./es";
import { fromPrepared, isHash, isLanguagePath, type LanguageCode, type LanguageFile, type PreparedFile } from "./files";
import { ITALIAN_FILES } from "./it";

const whole = (field: unknown): boolean => typeof field === "number" && Number.isInteger(field) && field > 0;

const isPreparedRow = (value: unknown): value is PreparedFile => {
  if (typeof value !== "object" || value === null) return false;
  const row = value as Record<string, unknown>;
  return typeof row["key"] === "string" && typeof row["sha256"] === "string" && isHash(row["sha256"]) && whole(row["size"]) && whole(row["width"]) && whole(row["height"]);
};

const isRow = (value: unknown): value is LanguageFile => isPreparedRow(value) && typeof (value as Record<string, unknown>)["path"] === "string" && isLanguagePath((value as unknown as LanguageFile).path);

const onLoopback = (): boolean => webAppBuild() && typeof location !== "undefined" && ["127.0.0.1", "localhost"].includes(location.hostname);

function italian(): readonly LanguageFile[] {
  if (!onLoopback()) return ITALIAN_FILES;
  const set = (globalThis as { __ITALIAN_FILES__?: unknown }).__ITALIAN_FILES__;
  return Array.isArray(set) && set.every(isRow) ? set : ITALIAN_FILES;
}

function site(code: "es" | "de", rows: readonly PreparedFile[]): readonly LanguageFile[] {
  if (!onLoopback()) return fromPrepared(code, rows);
  const set = (globalThis as { __LANGUAGE_FILES__?: Record<string, unknown> }).__LANGUAGE_FILES__?.[code];
  return Array.isArray(set) && set.every(isPreparedRow) ? fromPrepared(code, set) : fromPrepared(code, rows);
}

/** The rows the queue downloads for each language: the generated list, or on a loopback page of the web app the smoke's own. Read once, when the module loads. */
export const LISTED: Readonly<Record<LanguageCode, readonly LanguageFile[]>> = { it: italian(), es: site("es", SPANISH_FILES), de: site("de", GERMAN_FILES) };

/** The Italian rows. */
export const ITALIAN_LISTED: readonly LanguageFile[] = LISTED.it;
