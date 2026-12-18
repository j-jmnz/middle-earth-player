// The Italian pictures' one address (files.ts): the bucket, a folder of digits, a file of digits with an optional side letter and `.jpg`, the folder being the code without its last three digits. Every row of the generated list has it.
import { describe, expect, it } from "vitest";

import { addressOf, fromPrepared, groupOf, isSitePath, ITALIAN_BUCKET, isLanguagePath, languageKey, languageOfGroup, languageUrl, pathsOf, picturesPathOf, queueFiles, siteUrl } from "./files";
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
    expect(languageKey("it", "01001")).toBe("it:01001");
    expect(languageKey("it", "01119.B")).toBe("it:01119.B");
    expect(pathsOf(ITALIAN_FILES).size).toBeGreaterThan(0);
  });
});

describe("the site's address of a Spanish or German picture", () => {
  const hash = "0123456789abcdef".repeat(4);

  it("is https://ringsplayer.app/pictures/<language>/<sha256> and nothing else", () => {
    expect(siteUrl(`es/${hash}`)).toBe(`https://ringsplayer.app/pictures/es/${hash}`);
    expect(siteUrl(`de/${hash}`)).toBe(`https://ringsplayer.app/pictures/de/${hash}`);
    for (const path of ["", hash, `it/${hash}`, `/es/${hash}`, `es/${hash}.jpg`, `es/${hash}/x`, `es/${hash.toUpperCase()}`, `es/${hash.slice(1)}`, `es/../${hash}`, `https://x.example/es/${hash}`, "01/01001.jpg"]) {
      expect(siteUrl(path), path).toBeNull();
      expect(isSitePath(path), path).toBe(false);
    }
  });

  it("is asked by language: Italian on the bucket, Spanish and German on the page's origin, never across languages", () => {
    expect(addressOf("it", "01/01001.jpg")).toBe(`${ITALIAN_BUCKET}/01/01001.jpg`);
    expect(addressOf("it", `es/${hash}`)).toBeNull();
    expect(addressOf("es", `es/${hash}`)).toBe(`https://ringsplayer.app/pictures/es/${hash}`);
    expect(addressOf("es", `es/${hash}`, "https://app.example")).toBe(`https://app.example/pictures/es/${hash}`);
    expect(addressOf("es", `de/${hash}`)).toBeNull();
    expect(addressOf("de", "01/01001.jpg")).toBeNull();
  });

  it("makes a prepared list's rows with their site path, in the language's own group and folder", () => {
    const rows = fromPrepared("de", [{ key: "01001", sha256: hash, size: 5, width: 3, height: 4 }]);
    expect(rows).toEqual([{ key: "01001", path: `de/${hash}`, sha256: hash, size: 5, width: 3, height: 4 }]);
    expect(queueFiles(rows, "de").map((row) => row.publisher)).toEqual(["language:de"]);
    expect(groupOf("es")).toBe("language:es");
    expect(languageOfGroup("language:de")).toBe("de");
    expect(languageOfGroup("official")).toBeNull();
    expect(languageKey("es", "01119.B")).toBe("es:01119.B");
    expect(picturesPathOf("es")).toBe("/pictures-es/");
  });
});
