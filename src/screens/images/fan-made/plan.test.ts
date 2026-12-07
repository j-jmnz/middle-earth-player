// What the phone's and the desktop's fan-made downloads count and fetch (plan.ts).
import { describe, expect, it } from "vitest";

import type { FanMadeFile } from "./files";
import { countOf, filesOf, heldBytesOf, publishersOf, staleOf, wantedOf } from "./plan";

const file = (key: string, publisher: string, sha: string, size: number): FanMadeFile => ({ key, publisher, sha256: sha.repeat(64), size, width: 750, height: 1050 });
const FILES = [file("1", "alep", "a", 100), file("1.B", "alep", "b", 200), file("2", "alep", "c", 300), file("9", "other", "d", 50)];

describe("the fan-made plan", () => {
  it("lists the publishers in the order they appear", () => {
    expect(publishersOf(FILES)).toEqual(["alep", "other"]);
    expect(publishersOf([])).toEqual([]);
  });

  it("counts a publisher's files held and in all, in files and in bytes", () => {
    const held = new Map([["a".repeat(64), 100], ["c".repeat(64), 300]]);
    expect(countOf(FILES, "alep", held)).toEqual({ id: "alep", held: 2, total: 3, heldBytes: 400, totalBytes: 600, wanted: 1 });
    expect(countOf(FILES, "alep", new Map())).toMatchObject({ held: 0, heldBytes: 0, wanted: 3 });
    expect(countOf(FILES, "none", held)).toMatchObject({ total: 0, totalBytes: 0 });
  });

  it("counts two keys of the same bytes as one file", () => {
    const twin = [file("1", "alep", "a", 100), file("1.B", "alep", "a", 100)];
    expect(filesOf(twin, "alep")).toHaveLength(1);
    expect(countOf(twin, "alep", new Map())).toMatchObject({ total: 1, totalBytes: 100 });
  });

  it("wants the files of one publisher that the device lacks, in the list's order", () => {
    const held = new Map([["b".repeat(64), 200]]);
    expect(wantedOf(FILES, "alep", held).map((each) => each.key)).toEqual(["1", "2"]);
    expect(wantedOf(FILES, "other", held).map((each) => each.key)).toEqual(["9"]);
  });

  it("finds a held file the list no longer names, and sums the bytes held", () => {
    const held = new Map([["a".repeat(64), 100], ["e".repeat(64), 77]]);
    expect(staleOf(FILES, held)).toEqual(["e".repeat(64)]);
    expect(heldBytesOf(held)).toBe(177);
    expect(heldBytesOf(new Map())).toBe(0);
  });
});
