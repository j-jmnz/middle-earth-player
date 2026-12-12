// Every reader of a card's picture goes through images/lookup.ts (the one place that puts a held Italian picture before the English one). A file that reads the scan map or the image store itself is
// one that implements them, one that queues the downloads (they ask what is held in English), or the scene's art (a scene never takes the Italian picture).
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const SCREENS = path.resolve(import.meta.dirname, "..");
const ALLOWED = [
  "images/lookup.ts",
  "images/store.ts",
  "images/store.canvaskit.ts",
  "images/scan-map.ts",
  "images/scan-map.canvaskit.ts",
  "images/queue.native.ts",
  "images/queue.canvaskit.ts",
  "art/art.tsx",
  "art/art.canvaskit.tsx",
];
const ALLOWED_DIRS = ["images/web/", "images/fan-made/", "images/official/", "images/language/", "images/storage/"];
const READS = /\b(?:scanAssets\s*[[(]|cachedImage\s*\(|useCachedImage\s*\()/;

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return sources(full);
    return /\.(ts|tsx)$/.test(name) && !/\.test\./.test(name) ? [full] : [];
  });
}

describe("the one picture lookup", () => {
  it("is the only reader of the scan map and the image store outside the files that implement them", () => {
    const readers = sources(SCREENS)
      .map((file) => path.relative(SCREENS, file).split(path.sep).join("/"))
      .filter((file) => !ALLOWED.includes(file) && !ALLOWED_DIRS.some((dir) => file.startsWith(dir)))
      .filter((file) => READS.test(readFileSync(path.join(SCREENS, file), "utf8")));
    expect(readers).toEqual([]);
  });
});
