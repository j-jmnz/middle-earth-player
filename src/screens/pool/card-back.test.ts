// A card's side B off the table (card-back.ts; issue #414).
import { describe, expect, it } from "vitest";

import { hasSideB, sideARow, sideBRow, sideBText } from "./card-back";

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

describe("sideARow", () => {
  it("keeps side A's lines only for a two-sided contract or objective, and leaves any other row as it is (307021)", () => {
    const text = "<b>Side A</b>\r\nFront.\r\n<b>Side B</b>\r\nBack.";
    expect(sideARow(row("x", { typeCode: "player-objective", text })).text).toBe("Front.");
    expect(sideARow(row("x", { typeCode: "contract", text })).text).toBe("Front.");
    const hero = row("01001", { typeCode: "hero", text });
    expect(sideARow(hero)).toBe(hero);
  });
});

describe("sideBRow", () => {
  const facts = { name: "Front", backName: null, upgraded: null, errata: "Errata.", cost: "2", threat: null, willpower: 5, attack: 4, defense: 4, health: 18, questPoints: 8, engagementCost: null };

  it("keeps none of side A's stats, which the catalog holds, and a quest stage's quest points, which only side B prints", () => {
    expect(sideBRow({ ...row("110136", { typeCode: "ship-objective" }), ...facts })).toMatchObject({ cost: null, willpower: null, attack: null, defense: null, health: null, questPoints: null, errata: null });
    expect(sideBRow({ ...row("01119"), ...facts }).questPoints).toBe(8);
  });

  it("takes side B's stats where the catalog holds them (a ship-objective's Upgraded side)", () => {
    expect(sideBRow({ ...row("110136", { typeCode: "ship-objective" }), ...facts, upgraded: { willpower: 6, attack: 5, defense: 5, health: 19 } })).toMatchObject({ willpower: 6, attack: 5, defense: 5, health: 19, cost: null });
  });

  it("takes side B's own title where it prints one", () => {
    expect(sideBRow({ ...row("x"), ...facts, backName: "Storm the Castle" }).name).toBe("Storm the Castle");
    expect(sideBRow({ ...row("x"), ...facts }).name).toBe("Front");
  });
});
