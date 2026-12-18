// The Italian pictures' one address (files.ts): the bucket, a folder of digits, a file of digits with an optional side letter and `.jpg`, the folder being the code without its last three digits. Every row of the generated list has it.
import { describe, expect, it } from "vitest";

import { ITALIAN_BUCKET, isLanguagePath, italianKey, languageUrl, pathsOf, queueFiles } from "./files";
import { ITALIAN_FILES } from "./it";

describe("languageUrl", () => {
  it("builds the address of a side A only card, a two-sided card and a six-digit code", () => {
    expect(languageUrl("01/01001.jpg")).toBe(`${ITALIAN_BUCKET}/01/01001.jpg`);
    expect(languageUrl("01/01119A.jpg")).toBe(`${ITALIAN_BUCKET}/01/01119A.jpg`);
    expect(languageUrl("01/01119B.jpg")).toBe(`${ITALIAN_BUCKET}/01/01119B.jpg`);
    expect(languageUrl("900/900101.jpg")).toBe(`${ITALIAN_BUCKET}/900/900101.jpg`);
  });

  it("refuses every other form", () => {
    for (const path of ["", "01001.jpg", "/01/01001.jpg", "01/01001.png", "01/01001.jpg?x=1", "01/01001.jpg#x", "01/01001C.jpg", "01/0100.jpg", "02/01001.jpg", "1/01001.jpg", "01/../01001.jpg", "../01/01001.jpg", "01/01001.jpg/x", "x/01001.jpg", "01/x1001.jpg", "900/01001.jpg", "https://example.test/01/01001.jpg", "01\\01001.jpg", "01/01001.JPG"]) {
      expect(languageUrl(path), path).toBeNull();
      expect(isLanguagePath(path), path).toBe(false);
    }
  });

  it("accepts every path of the generated list", () => {
    for (const file of ITALIAN_FILES) expect(languageUrl(file.path), file.path).toBe(`${ITALIAN_BUCKET}/${file.path}`);
  });
});

describe("the queue's rows", () => {
  it("make one row for each file in the one group, keyed as the image store keeps them", () => {
    const rows = queueFiles(ITALIAN_FILES);
    expect(rows).toHaveLength(ITALIAN_FILES.length);
    expect(new Set(rows.map((row) => row.publisher))).toEqual(new Set(["language:it"]));
    expect(italianKey("01001")).toBe("it:01001");
    expect(italianKey("01119.B")).toBe("it:01119.B");
    expect(pathsOf(ITALIAN_FILES).size).toBeGreaterThan(0);
  });
});
