// `pnpm assets thin` (scripts/build/thin-map.ts): the scan map becomes the map of the pictures that stay bundled; with no such map nothing changes.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { THIN_MAP } from "./pack-official.ts";
import { useThinMap } from "./thin-map.ts";

let root: string;
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "thin-map-"));
  mkdirSync(path.join(root, "assets/scans"), { recursive: true });
  mkdirSync(path.join(root, "src/screens/images"), { recursive: true });
  writeFileSync(path.join(root, "src/screens/images/scan-map.ts"), "full");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("pnpm assets thin", () => {
  it("puts the map of the bundled rest in the scan map's place", () => {
    writeFileSync(path.join(root, "assets/scans", THIN_MAP), "thin");
    expect(useThinMap(root)).toBe(true);
    expect(readFileSync(path.join(root, "src/screens/images/scan-map.ts"), "utf8")).toBe("thin");
  });

  it("changes nothing when the pack wrote no such map", () => {
    expect(useThinMap(root)).toBe(false);
    expect(readFileSync(path.join(root, "src/screens/images/scan-map.ts"), "utf8")).toBe("full");
  });
});
