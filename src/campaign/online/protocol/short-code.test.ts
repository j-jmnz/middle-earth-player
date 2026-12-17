// The short code's alphabet, its two groups and its reading (docs/architecture.md, Online session, The short code).
import { describe, expect, it } from "vitest";

import { formatShortCode, isShortCode, parseShortCode, SHORT_CODE_ALPHABET, SHORT_CODE_LENGTH } from "./short-code.ts";

describe("the short code's alphabet", () => {
  it("has no character that looks like another", () => {
    const pairs = ["0O", "1IL", "5S", "8B", "2Z", "UV"];
    for (const group of pairs) expect([...group].filter((character) => SHORT_CODE_ALPHABET.includes(character)).length).toBeLessThanOrEqual(1);
    for (const gone of "01OIL5S8BZUV") expect(SHORT_CODE_ALPHABET).not.toContain(gone);
  });

  it("holds each character once, capitals and digits only", () => {
    expect(new Set(SHORT_CODE_ALPHABET).size).toBe(SHORT_CODE_ALPHABET.length);
    expect(SHORT_CODE_ALPHABET).toMatch(/^[2-9A-Z]+$/);
    expect(SHORT_CODE_ALPHABET.length).toBe(24);
  });
});

describe("formatShortCode and parseShortCode", () => {
  it("shows two groups of three", () => {
    expect(formatShortCode("K7M2QD")).toBe("K7M · 2QD");
    expect(formatShortCode("not a code")).toBe("not a code");
  });

  it("reads any letter case, with or without a separator", () => {
    for (const text of ["K7M2QD", "k7m2qd", "K7M 2QD", "k7m · 2qd", "K7M-2QD", " K7M.2QD ", "K7M_2QD", "k7m•2qd"]) expect(parseShortCode(text)).toBe("K7M2QD");
    expect(parseShortCode(formatShortCode("K7M2QD"))).toBe("K7M2QD");
  });

  it("refuses a text that is no short code", () => {
    for (const text of ["", "K7M2Q", "K7M2QDD", "K7M20D", "K7M2QI", "K7M 2QD 9", "ringsplayer", "K7M2Q!"]) expect(parseShortCode(text)).toBeNull();
    expect(isShortCode("k7m2qd")).toBe(false);
    expect(isShortCode("K7M2QD")).toBe(true);
    expect(isShortCode(12)).toBe(false);
    expect(SHORT_CODE_LENGTH).toBe(6);
  });
});
