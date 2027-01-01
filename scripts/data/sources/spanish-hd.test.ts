// `pnpm data sync spanish-hd` (spanish-hd.ts): what each file of a delivery is taken as, what is refused, the eleven quest cards numbered in the player's own order, a later run over an earlier one,
// and the check against the site's originals. Over drawn pictures and the committed rows.
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { loadCards } from "../load-cards.ts";
import { sha256 } from "./fetch.ts";
import { keyOf, readHdRows, type HdFile, type LanguageFile } from "./language-pictures.ts";
import { checkAgainstSite, checkLines } from "./spanish-hd-check.ts";
import { deliveredFiles, hdNameOf, hdRecord, mergeHdRows, readHdFiles, type Delivered } from "./spanish-hd.ts";

const cards = new Map(loadCards().filter((card) => card.origin === undefined).map((card) => [card.code, card]));

const png = async (shade: number, width = 75, height = 105) => new Uint8Array(await sharp({ create: { width, height, channels: 3, background: { r: shade, g: shade, b: shade } } }).png().toBuffer());
const file = (name: string, body: Uint8Array): Delivered => ({ name, body: () => body });
const taken = (name: string) => {
  const card = hdNameOf(name, cards);
  return "reason" in card ? card.reason : keyOf(card);
};

describe("the names of a delivery", () => {
  it("are a card's code with its side, six digits too", () => {
    expect(["02001.png", "02011.b.png", "02011.B.png", "040076.png"].map(taken)).toEqual(["02001", "02011.B", "02011.B", "040076"]);
  });

  it("are refused with the reason when they are no card of ours", () => {
    expect(taken("cover.png")).toMatch(/not <code>/);
    expect(taken("99999.png")).toMatch(/no official card 99999/);
    expect(taken("02001.b.png")).toMatch(/02001 has no side B/);
  });

  // The player's numbers of Flight from Moria and Foundations of Stone, each read against our card.
  it.each([
    ["03070.b.png", "03075.B"],
    ["03071.b.png", "03071.B"],
    ["03072.b.png", "03073.B"],
    ["03073.b.png", "03074.B"],
    ["03074.b.png", "03070.B"],
    ["03075.b.png", "03076.B"],
    ["03076b.png", "03072.B"],
    ["04114.b.png", "04117.B"],
    ["04115.b.png", "04114.B"],
    ["04116.b.png", "04115.B"],
    ["04117.b.png", "04116.B"],
  ])("take %s as %s, and its side A with it", (name, key) => {
    expect(taken(name)).toBe(key);
    expect(taken(name.replace(/\.?b\.png$/, ".png"))).toBe(key.replace(".B", ""));
  });
});

describe("reading a delivery", () => {
  it("keeps each picture, leaves out the site's old one and refuses a file that is no picture, a cut one and a second file of a side", async () => {
    const whole = await png(90);
    const run = await readHdFiles(
      [file("02001.png", whole), file("03076.B.png", whole), file("02002.png", new Uint8Array([1, 2, 3])), file("02003.png", whole.subarray(0, 60)), file("02011.b.png", whole), file("02011.B.png", whole)],
      cards,
    );
    expect(run.kept.map(({ row }) => [keyOf(row), row.file, row.width, row.height, row.type])).toEqual([
      ["02001", "02001.png", 75, 105, "png"],
      ["02011.B", "02011.b.png", 75, 105, "png"],
    ]);
    expect(run.leftOut.map((each) => each.file)).toEqual(["03076.B.png"]);
    expect(run.refused.map((each) => each.file).sort()).toEqual(["02002.png", "02003.png", "02011.B.png"]);
    expect(run.refused.find((each) => each.file === "02002.png")?.reason).toMatch(/not a picture/);
  });

  it("reads a folder and its subfolders, without hidden files or an archiver's own", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "spanish-hd-"));
    for (const name of ["02001.png", "in/02002.png", "__MACOSX/02003.png", ".DS_Store"]) {
      mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
      writeFileSync(path.join(dir, name), name);
    }
    expect(deliveredFiles(dir).map((each) => each.name).sort()).toEqual(["02001.png", "02002.png"]);
  });
});

describe("the source's rows and record", () => {
  const row = (code: string, hash: string): HdFile => ({ code, side: "A", file: `${code}.png`, sha256: hash, size: 1, width: 1, height: 1, type: "png" });

  it("adds a later run's rows and replaces only those it brings", () => {
    expect(mergeHdRows([row("02001", "a"), row("02002", "b")], [row("02002", "c"), row("05001", "d")])).toEqual([row("02001", "a"), row("02002", "c"), row("05001", "d")]);
  });

  it("pins each original with the name it came under and no address, and keeps its date when nothing changed", () => {
    const write = (relative: string, url: string, body: string) => ({ path: `raw/${relative}`, url, sha256: sha256(body), bytes: body.length });
    const first = hdRecord([row("02001", "a".repeat(64))], undefined, write);
    expect(first.files[1]).toEqual({ path: "pictures-spanish-hd/02001.png", url: "02001.png", sha256: "a".repeat(64), bytes: 1 });
    expect(first.note).toContain("wilk09");
    expect(hdRecord([row("02001", "a".repeat(64))], { ...first, fetchedAt: "then" }, write).fetchedAt).toBe("then");
  });

  it("holds the committed delivery: one row for each card and side", () => {
    const rows = readHdRows();
    expect(new Set(rows.map(keyOf)).size).toBe(rows.length);
    expect(rows.find((each) => keyOf(each) === "03072.B")?.file).toBe("03076b.png");
  });
});

describe("the check against the site's originals", () => {
  // Two quest cards of one pack, told apart by which half is light.
  const half = async (left: number, right: number) =>
    new Uint8Array(await sharp({ create: { width: 75, height: 105, channels: 3, background: { r: left, g: left, b: left } } }).composite([{ input: { create: { width: 37, height: 105, channels: 3, background: { r: right, g: right, b: right } } }, left: 38, top: 0 }]).png().toBuffer());
  const row = (code: string): LanguageFile => ({ code, side: "B", url: "u", sha256: "", size: 0, width: 75, height: 105, type: "png" });
  const delivered = (code: string, body: Uint8Array) => ({ row: { code, side: "B" as const, file: `${code}.b.png`, sha256: "", size: 0, width: 75, height: 105, type: "png" as const }, body });

  it("names a file that looks more like another card of its pack, and counts the cards it had no original for", async () => {
    const one = await half(20, 220);
    const two = await half(220, 20);
    const originals: Record<string, Uint8Array> = { "03070": one, "03075": two };
    const check = await checkAgainstSite([delivered("03070", two), delivered("03075", two), delivered("03071", one)], cards, { rows: [row("03070"), row("03075")], original: (each) => originals[each.code] ?? null });
    expect(check).toEqual({ compared: 2, uncompared: ["03071.b.png"], suspects: [{ file: "03070.b.png", key: "03070.B", other: "03075.B" }] });
    expect(checkLines(check).warn).toHaveLength(2);
    expect(checkLines(check).warn[1]).toMatch(/by eye/);
  });
});
