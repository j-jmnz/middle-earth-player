import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { readItalianRows, renderItalianFiles } from "../italian-files.ts";
import { italianAddresses, italianPath, italianRow, jpegSize, renderItalianRaw } from "./italian.ts";

const card = (code: string, back: boolean, pack = "Core") => ({ code, back: back ? { name: null, text: null, questPoints: null, stage: null } : null, printings: [{ pack, number: 1 }] });

// A JPEG header: SOI, an APP0 segment, then a frame header of 781 rows by 546 columns.
const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x03, 0x0d, 0x02, 0x22, 0x03, 0, 0, 0, 0, 0, 0, 0, 0, 0]);

describe("the Italian file rule", () => {
  it("names a side-A-only card <folder>/<code>.jpg", () => {
    expect(italianAddresses([card("01001", false)])).toEqual([{ key: "01001", path: "01/01001.jpg" }]);
  });

  it("names a two-sided card by its two sides and never <code>.jpg", () => {
    expect(italianAddresses([card("01119", true)])).toEqual([
      { key: "01119", path: "01/01119A.jpg" },
      { key: "01119.B", path: "01/01119B.jpg" },
    ]);
  });

  it("drops the last three digits of a six-digit code for the folder", () => {
    expect(italianPath("100158", null)).toBe("100/100158.jpg");
    expect(italianPath("900101", null)).toBe("900/900101.jpg");
  });

  it("leaves out the MotKA pack and a fan-made card", () => {
    expect(italianAddresses([card("9901014", false, "MotKA"), { ...card("01002", false), origin: { publisher: "x", version: "1" } } as never])).toEqual([]);
  });
});

describe("a row", () => {
  it("holds the key, path, hash, size and the JPEG's size", () => {
    expect(jpegSize(JPEG)).toEqual({ width: 546, height: 781 });
    const row = italianRow({ key: "01001", path: "01/01001.jpg" }, JPEG);
    expect(Object.keys(row)).toEqual(["key", "path", "sha256", "size", "width", "height"]);
    expect(row).toMatchObject({ key: "01001", path: "01/01001.jpg", size: JPEG.length, width: 546, height: 781 });
    expect(row.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it("refuses a body that is not a JPEG", () => {
    expect(() => jpegSize(Uint8Array.from([1, 2, 3, 4]))).toThrow("not a JPEG");
  });
});

describe("the build output", () => {
  it("writes the rows of a raw fixture as data, sorted, and an empty list without a raw file", () => {
    const rows = [italianRow({ key: "01001.B", path: "01/01001B.jpg" }, JPEG), italianRow({ key: "01001", path: "01/01001A.jpg" }, JPEG)];
    const dir = mkdtempSync(path.join(tmpdir(), "italian-"));
    expect(readItalianRows(dir)).toEqual([]);
    mkdirSync(path.join(dir, "italian"));
    writeFileSync(path.join(dir, "italian", "files.json"), renderItalianRaw(rows));
    const read = readItalianRows(dir);
    expect(read.map((row) => row.key)).toEqual(["01001", "01001.B"]);
    const text = renderItalianFiles(read);
    expect(text).toContain("Do not edit");
    expect(text).toContain(`{ key: "01001", path: "01/01001A.jpg", sha256: "${rows[1]?.sha256}", size: ${JPEG.length}, width: 546, height: 781 },`);
    expect(text).not.toContain("require");
    expect(renderItalianFiles([])).toContain("= [];");
  });
});
