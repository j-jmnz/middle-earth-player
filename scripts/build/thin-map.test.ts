// `pnpm assets thin` (scripts/build/thin-map.ts): the download list and the scan map become the ones the pack wrote beside the pictures; without both nothing changes.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { THIN_LIST, THIN_MAP } from "./pack-official.ts";
import { useThinMap } from "./thin-map.ts";

let root: string;
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "thin-map-"));
  mkdirSync(path.join(root, "assets/scans"), { recursive: true });
  mkdirSync(path.join(root, "src/screens/images/official"), { recursive: true });
  writeFileSync(path.join(root, "src/screens/images/official/list.ts"), "empty");
  writeFileSync(path.join(root, "src/screens/images/scan-map.ts"), "full");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("pnpm assets thin", () => {
  const now = () => [readFileSync(path.join(root, "src/screens/images/scan-map.ts"), "utf8"), readFileSync(path.join(root, "src/screens/images/official/list.ts"), "utf8")];

  it("puts the rows in the list's place and the map of the bundled rest in the scan map's", () => {
    writeFileSync(path.join(root, "assets/scans", THIN_MAP), "thin");
    writeFileSync(path.join(root, "assets/scans", THIN_LIST), "rows");
    expect(useThinMap(root)).toBe(true);
    expect(now()).toEqual(["thin", "rows"]);
  });

  it("changes nothing unless the pack wrote both", () => {
    expect(useThinMap(root)).toBe(false);
    writeFileSync(path.join(root, "assets/scans", THIN_MAP), "thin");
    expect(useThinMap(root)).toBe(false);
    expect(now()).toEqual(["full", "empty"]);
  });
});
