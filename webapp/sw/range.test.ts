import { describe, expect, it } from "vitest";

import { parseRange } from "./range.ts";

describe("a Range header", () => {
  it("reads a start and an end", () => {
    expect(parseRange("bytes=0-99", 1000)).toEqual({ start: 0, end: 99 });
    expect(parseRange("bytes=500-999", 1000)).toEqual({ start: 500, end: 999 });
  });

  it("reads an open end as the last byte, which Safari's audio asks for first", () => {
    expect(parseRange("bytes=0-", 1000)).toEqual({ start: 0, end: 999 });
    expect(parseRange("bytes=900-", 1000)).toEqual({ start: 900, end: 999 });
  });

  it("reads a suffix as the last bytes", () => {
    expect(parseRange("bytes=-100", 1000)).toEqual({ start: 900, end: 999 });
    expect(parseRange("bytes=-5000", 1000)).toEqual({ start: 0, end: 999 });
  });

  it("clips an end past the file", () => {
    expect(parseRange("bytes=990-5000", 1000)).toEqual({ start: 990, end: 999 });
  });

  it("refuses a start past the file", () => {
    expect(parseRange("bytes=1000-", 1000)).toBe("unsatisfiable");
    expect(parseRange("bytes=-0", 1000)).toBe("unsatisfiable");
    expect(parseRange("bytes=0-", 0)).toBe("unsatisfiable");
  });

  it("leaves a form it does not answer in parts to the whole file", () => {
    expect(parseRange(null, 1000)).toBeNull();
    expect(parseRange("items=0-5", 1000)).toBeNull();
    expect(parseRange("bytes=0-5,10-20", 1000)).toBeNull();
    expect(parseRange("bytes=-", 1000)).toBeNull();
    expect(parseRange("bytes=50-10", 1000)).toBeNull();
  });
});
