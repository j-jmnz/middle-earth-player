// The official download list a release's pack writes (scripts/build/pack-official.ts): a packed picture the site serves under the same name and size is a row and leaves the scan map; one it does not serve
// stays bundled; a plain pack writes the empty list and no second map; a site that does not answer leaves every picture bundled.
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { isPictureName, OFFICIAL_PATH, OFFICIAL_SITE, officialUrl } from "../../src/screens/images/official/files.ts";
import { sha256 } from "../data/sources/fetch.ts";
import { ASK_VARIABLE, LIST_URL, SCANS_FOLDER, SITE, SITE_NAME, listSource, packOfficial, servedPictures, siteName, splitPacked, type Packed } from "./pack-official.ts";
import { writeScanMap } from "./pack-scans.ts";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);
const md5 = (body: Uint8Array): string => createHash("md5").update(body).digest("hex");

const FILES: Record<string, Uint8Array> = { "01001.jpg": bytes("side a"), "01001.B.jpg": bytes("side b"), "01119.scene.jpg": bytes("scene"), "22001.png": bytes("new card") };
const PACKED: Packed[] = [
  { code: "01001", filename: "01001.jpg", width: 800, height: 1200 },
  { code: "01001.B", filename: "01001.B.jpg", width: 800, height: 1200 },
  { code: "01119.scene", filename: "01119.scene.jpg", width: 900, height: 500 },
  { code: "22001", filename: "22001.png", width: 800, height: 1200 },
];
const read = (filename: string): Uint8Array => FILES[filename] ?? new Uint8Array();
const nameOf = (filename: string): string => siteName(filename, read(filename));
// The site serves the first three; of the new card it has an older file under another name.
const siteList = {
  version: 1,
  kinds: {
    pictures: [
      { folder: SCANS_FOLDER, files: { [nameOf("01001.jpg")]: 6, [nameOf("01001.B.jpg")]: 6, [nameOf("01119.scene.jpg")]: 5, [`22001.${"0".repeat(32)}.png`]: 99 } },
      { folder: "fan-made/", origin: "alep", files: { [nameOf("22001.png")]: 8 } },
    ],
    music: [{ folder: "assets/assets/music/", files: { "bree.mp3": 1 } }],
  },
};

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "pack-official-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const logOf = () => {
  const lines = { info: [] as string[], warn: [] as string[], notice: [] as string[] };
  return { lines, log: { info: (line: string) => lines.info.push(line), warn: (line: string) => lines.warn.push(line), notice: (line: string) => lines.notice.push(line) } };
};

describe("the official download list", () => {
  it("names a packed file as the web export does, and the app builds the same address", () => {
    expect(siteName("01001.B.jpg", bytes("side b"))).toBe(`01001.B.${md5(bytes("side b"))}.jpg`);
    expect(SITE_NAME.test(nameOf("01119.scene.jpg"))).toBe(true);
    expect(isPictureName(nameOf("01119.scene.jpg"))).toBe(true);
    expect([SITE, `/${SCANS_FOLDER}`]).toEqual([OFFICIAL_SITE, OFFICIAL_PATH]);
    expect(officialUrl("x")).toBe(`${SITE}/${SCANS_FOLDER}x`);
    expect(LIST_URL).toBe("https://ringsplayer.app/offline-files.json");
    expect(ASK_VARIABLE).toBe("PACK_DOWNLOADS");
  });

  it("reads only the official pictures of a site's list, and nothing from what is no list", () => {
    expect([...servedPictures(siteList).keys()].sort()).toEqual([nameOf("01001.B.jpg"), nameOf("01001.jpg"), nameOf("01119.scene.jpg"), `22001.${"0".repeat(32)}.png`].sort());
    for (const odd of [null, 3, {}, { kinds: {} }, { kinds: { pictures: "x" } }, { kinds: { pictures: [null, { folder: SCANS_FOLDER, files: { "../x.jpg": 1, [nameOf("01001.jpg")]: "6" } }] } }]) expect(servedPictures(odd).size).toBe(0);
  });

  it("lists a picture the site serves under the same name and size, and leaves the rest bundled", () => {
    const { rows, bundled } = splitPacked(PACKED, read, servedPictures(siteList));
    expect(rows.map((row) => row.key)).toEqual(["01001", "01001.B", "01119.scene"]);
    expect(rows[0]).toEqual({ key: "01001", name: nameOf("01001.jpg"), sha256: sha256(bytes("side a")), size: 6, width: 800, height: 1200 });
    expect(bundled.map((entry) => entry.code)).toEqual(["22001"]);
    // The same name at another size is not the same file.
    const other = new Map(servedPictures(siteList)).set(nameOf("01001.jpg"), 7);
    expect(splitPacked(PACKED, read, other).bundled.map((entry) => entry.code)).toEqual(["01001", "22001"]);
  });

  it("writes rows with no require of any file", () => {
    const source = listSource(splitPacked(PACKED, read, servedPictures(siteList)).rows);
    expect(source).not.toMatch(/require|moduleId|assets\//);
    expect(source.match(/sha256:/g)?.length).toBe(3);
    expect(listSource([])).toBe(readFileSync(path.join(ROOT, "src/screens/images/official/list.ts"), "utf8"));
  });

  const run = (asked: boolean, list: () => Promise<unknown>) => {
    const { lines, log } = logOf();
    const listPath = path.join(dir, "list.ts");
    const thinListPath = path.join(dir, "thin-list.ts");
    const thinMapPath = path.join(dir, "thin-map.ts");
    return packOfficial({ asked, packed: PACKED, read, siteList: list, listPath, thinListPath, thinMapPath, writeMap: writeScanMap, log }).then((rows) => ({ rows, lines, listPath, thinListPath, thinMapPath }));
  };

  it("asked: writes the rows and a scan map of the rest beside the pictures, and the empty list", async () => {
    const { rows, lines, listPath, thinListPath, thinMapPath } = await run(true, () => Promise.resolve(siteList));
    expect(rows).toHaveLength(3);
    expect(readFileSync(listPath, "utf8")).toBe(listSource([]));
    expect(readFileSync(thinListPath, "utf8")).toContain(`name: "${nameOf("01001.B.jpg")}"`);
    const map = readFileSync(thinMapPath, "utf8");
    expect(map).toContain('require("../../../assets/scans/22001.png")');
    expect(map).not.toContain("01001");
    expect(lines.warn).toEqual([]);
    expect(lines.notice[0]).toMatch(/^3 official pictures .* listed for download; 1 the site does not serve yet stay bundled/);
  });

  it("not asked: writes the empty list, deletes earlier rows and second map and asks nothing", async () => {
    writeFileSync(path.join(dir, "thin-map.ts"), "old");
    writeFileSync(path.join(dir, "thin-list.ts"), "old");
    const { rows, listPath, thinListPath, thinMapPath } = await run(false, () => Promise.reject(new Error("asked")));
    expect(rows).toEqual([]);
    expect(readFileSync(listPath, "utf8")).toBe(listSource([]));
    expect([existsSync(thinListPath), existsSync(thinMapPath)]).toEqual([false, false]);
  });

  it("a site that does not answer leaves every picture bundled, with one warning", async () => {
    const { rows, lines, thinMapPath } = await run(true, () => Promise.reject(new Error("offline")));
    expect(rows).toEqual([]);
    expect(readFileSync(thinMapPath, "utf8").match(/require\(/g)?.length).toBe(PACKED.length);
    expect(lines.warn[0]).toContain("did not answer (offline)");
  });
});
