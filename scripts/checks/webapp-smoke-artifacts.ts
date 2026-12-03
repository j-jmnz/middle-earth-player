// What a failed check of the web app smoke leaves for a person to read afterwards (`--artifacts <dir>`, off by default; webapp-smoke.ts): a screenshot of the page and the failure's full text with the
// page report, one pair of files for each failed check, named for the engine and the check. The release workflow's check has none; `.github/workflows/webapp-check.yml` uploads the folder.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import type { Page } from "playwright";

/** The file name (no extension) for a failed check: the engine, then the check's name in lower case with each run of other characters as one dash, cut at 80 characters. Pure. */
export function artifactName(engine: string, check: string): string {
  const slug = check.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "");
  return `${engine}-${slug || "check"}`;
}

/** Writes the failure's text and, when the page is still there, its screenshot into `dir`. Never throws: a failed save must not hide the check's own failure. */
export async function saveFailure(dir: string, engine: string, check: string, detail: string, page: Page | undefined): Promise<void> {
  const base = path.join(dir, artifactName(engine, check));
  try {
    mkdirSync(dir, { recursive: true });
    writeFileSync(`${base}.txt`, `${engine}: ${check}\n\n${detail}\n`);
    await page?.screenshot({ path: `${base}.png`, timeout: 10_000 });
  } catch {
    // The text is saved first; a page that is closed or navigating has no picture.
  }
}
