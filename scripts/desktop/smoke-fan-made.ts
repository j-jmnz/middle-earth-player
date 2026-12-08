// The smoke check of the fan-made pictures (docs/architecture.md, Fan-made pictures on the phone and the desktop): a picture planted in the profile's `fan-made` folder before launch is held, and the page reads
// it at app://.../fan-made/<sha256> with the page's origin and its type; a hash that is not held is a 404; the preload refuses a name that is no hash; and a part file left by a closed app is gone once the folder is read.
// The download itself reaches the site, which the smoke does not: desktop/fan-made.test.ts runs it with a fake fetch. A build whose list names a fan-made picture deletes a file the list does not name when the app
// starts, so with such a list the planted file must be gone, which is the stale rule.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import type { Page } from "playwright";

import { DESKTOP_API } from "../../desktop/identity.ts";
import { ROOT } from "./shell.ts";

// A 1 x 1 PNG.
const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==", "base64");
export const PLANTED = createHash("sha256").update(PIXEL).digest("hex");
const ABSENT = "e".repeat(64);
const LIST = path.join(ROOT, "src/screens/images/fan-made/list.ts");
const OFFICIAL_LIST = path.join(ROOT, "src/screens/images/official/list.ts");

/** One of the shell's two picture folders: its folder in the profile, its object on the preload and its path on app://. */
export type Kind = { folder: string; member: "fanMade" | "pictures"; path: string };
export const FAN_MADE: Kind = { folder: "fan-made", member: "fanMade", path: "/fan-made/" };
/** The official pictures of a build that downloads them (docs/architecture.md, Official pictures on the phone and the desktop): the same store over its own folder. */
export const OFFICIAL: Kind = { folder: "pictures", member: "pictures", path: "/pictures/" };

/** Plants the picture and a part file in a profile's folder, before the app opens it. */
export function plantFanMade(userData: string, kind: Kind = FAN_MADE): void {
  const folder = path.join(userData, kind.folder);
  mkdirSync(folder, { recursive: true });
  writeFileSync(path.join(folder, PLANTED), PIXEL);
  writeFileSync(path.join(folder, `${ABSENT}.part`), "half");
}

/** Whether the checkout's list names a fan-made picture (the export was built with it). */
export const listNamesPictures = (): boolean => /sha256:/.test(readFileSync(LIST, "utf8"));

/** Whether the checkout's list names an official picture for download (the export was built after `pnpm assets thin`). */
export const listNamesOfficial = (): boolean => /sha256:/.test(readFileSync(OFFICIAL_LIST, "utf8"));

/** `listed` is whether the build's list names pictures, or null for a packed app, whose list this run cannot read: it may have removed the planted file as stale, or kept it. */
export async function fanMadeCheck(page: Page, userData: string, listed: boolean | null, kind: Kind = FAN_MADE): Promise<string> {
  const seen = await page.evaluate(
    async ({ api, sha, absent, member, at }) => {
      const shell = (globalThis as unknown as Record<string, Record<string, { held(): Promise<Record<string, number>>; fetch(sha256: string, name?: string): Promise<string | null> }>>)[api]?.[member];
      if (!shell) return null;
      const held = await shell.held();
      const kept = await fetch(`${at}${sha}`);
      const missing = await fetch(`${at}${absent}`);
      // A name that is no hash, and a hash with a file name that is no picture's on the site: neither is asked for.
      return { held, status: kept.status, type: kept.headers.get("content-type"), bytes: (await kept.arrayBuffer()).byteLength, missing: missing.status, odd: await shell.fetch("../../etc/passwd"), oddName: await shell.fetch(absent, "../../etc/passwd") };
    },
    { api: DESKTOP_API, sha: PLANTED, absent: ABSENT, member: kind.member, at: kind.path },
  );
  if (!seen) throw new Error(`the preload has no ${kind.member} object`);
  if (kind.member === "pictures" && seen.oddName !== "failed") throw new Error(`a file name that is no picture's answered ${String(seen.oddName)}, not failed`);
  if (seen.missing !== 404) throw new Error(`a hash that is not held answered ${seen.missing}, not 404`);
  if (seen.odd !== "failed") throw new Error(`a name that is no hash answered ${String(seen.odd)}, not failed`);
  if (existsSync(path.join(userData, kind.folder, `${ABSENT}.part`))) throw new Error("a part file was left in the folder");
  if (listed === null && !(PLANTED in seen.held)) {
    if (seen.status !== 404) throw new Error(`a picture that is not held answered ${seen.status}, not 404`);
    return "the packed app removed the planted file as stale; a hash not held is a 404; no part file is left";
  }
  if (listed === true) {
    if (PLANTED in seen.held || existsSync(path.join(userData, kind.folder, PLANTED))) throw new Error("a file the list does not name was not removed at launch");
    return "the list names pictures, so the planted file went as stale; a hash not held is a 404; no part file is left";
  }
  if (seen.held[PLANTED] !== PIXEL.byteLength) throw new Error(`the planted picture is not held (${JSON.stringify(seen.held)})`);
  if (seen.status !== 200 || seen.type !== "image/png" || seen.bytes !== PIXEL.byteLength) throw new Error(`the planted picture was answered ${seen.status} ${String(seen.type)} ${seen.bytes} bytes`);
  return `the planted picture is held and read at ${kind.path}<sha256> as image/png; a hash not held is a 404; no part file is left`;
}
