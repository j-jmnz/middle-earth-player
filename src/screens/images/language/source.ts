// The Italian picture list this build reads (docs/architecture.md, Web app): the generated rows (it.ts). The web app's smoke (scripts/checks/webapp-smoke-italian.ts) has no real bucket to hash, so a page on this
// machine's own loopback address (127.0.0.1 or localhost) may carry its own rows in `__ITALIAN_FILES__`, set before the app loads. The deployed site, the phone and the desktop never read it, and the address asked stays the
// owner's bucket in every case (the smoke answers it from the browser's routes).
import { webAppBuild } from "../../nav/webapp";
import { isHash, isLanguagePath, type ItalianFile } from "./files";
import { ITALIAN_FILES } from "./it";

const isRow = (value: unknown): value is ItalianFile => {
  if (typeof value !== "object" || value === null) return false;
  const row = value as Record<string, unknown>;
  const whole = (field: unknown): boolean => typeof field === "number" && Number.isInteger(field) && field > 0;
  return typeof row["key"] === "string" && typeof row["path"] === "string" && isLanguagePath(row["path"]) && typeof row["sha256"] === "string" && isHash(row["sha256"]) && whole(row["size"]) && whole(row["width"]) && whole(row["height"]);
};

function listed(): readonly ItalianFile[] {
  if (!webAppBuild() || typeof location === "undefined" || !["127.0.0.1", "localhost"].includes(location.hostname)) return ITALIAN_FILES;
  const set = (globalThis as { __ITALIAN_FILES__?: unknown }).__ITALIAN_FILES__;
  return Array.isArray(set) && set.every(isRow) ? set : ITALIAN_FILES;
}

/** The rows the queue downloads: the generated list, or on a loopback page of the web app the smoke's own. Read once, when the module loads. */
export const ITALIAN_LISTED: readonly ItalianFile[] = listed();
