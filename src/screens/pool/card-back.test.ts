// A card's side B off the table (card-back.ts; issue #414).
import { describe, expect, it } from "vitest";

import { hasSideB, sideBText } from "./card-back";

const row = (code: string, over: Partial<{ typeCode: string; text: string | null; backImagesrc: string | null }> = {}) => ({ code, typeCode: "quest", text: null, backImagesrc: null, ...over });

describe("hasSideB", () => {
  it("finds a quest stage's side B by its picture, a campaign card's by its ledger lines, and none on a player card", () => {
    expect(hasSideB(row("01119", { backImagesrc: "https://example.test/01119-B.jpg" }))).toBe(true);
    expect(hasSideB(row("01129", { typeCode: "campaign" }))).toBe(true);
    expect(hasSideB(row("01001", { typeCode: "hero", text: "Sentinel." }))).toBe(false);
  });

  it("finds a two-sided contract's side B in its own text", () => {
    expect(hasSideB(row("x", { typeCode: "contract", text: "<b>Side A</b>\r\nFront.\r\n<b>Side B</b>\r\nBack." }))).toBe(true);
  });
});

describe("sideBText", () => {
  it("reads side B's lines, and never side A's when the ledger holds none for side B", () => {
    expect(sideBText(row("01129", { typeCode: "campaign" }))).toMatch(/^Resolution: Each player earns 1 copy of the Mendor's Support boon card/);
    expect(sideBText(row("01119", { text: "Setup: Search the encounter deck for 1 copy of the Forest Spider" }))).toBeNull();
    expect(sideBText(row("x", { typeCode: "contract", text: "<b>Side A</b>\r\nFront.\r\n<b>Side B</b>\r\nBack." }))).toBe("Back.");
  });
});
