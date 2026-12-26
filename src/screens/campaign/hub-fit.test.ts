import { describe, expect, it } from "vitest";

import { extraLines, heroDrop, paintingHeight, wordLines } from "./hub-fit.ts";

const SMALL = 0.875;
const tall = (height: number, s = SMALL) => height / s;

describe("paintingHeight", () => {
  it("keeps the usual height wherever the primary ends above the dock", () => {
    for (const height of [640, 667, 844, 932]) expect(paintingHeight({ tall: tall(height), rows: 2, usual: 92, inset: 14 }), String(height)).toBe(92);
    expect(paintingHeight({ tall: tall(568), rows: 1, usual: 140, inset: 14 })).toBe(140);
  });

  it("shortens two seats' paintings on the smallest phone, and more under a line over the title", () => {
    const plain = paintingHeight({ tall: tall(568), rows: 2, usual: 92, inset: 14 });
    expect(plain).toBeLessThan(92);
    expect(plain).toBeGreaterThanOrEqual(58);
    expect(paintingHeight({ tall: tall(568), rows: 2, usual: 92, inset: 14, extra: 16 })).toBeLessThan(plain);
  });

  it("never goes under the room of its marks and a name on two lines", () => {
    expect(paintingHeight({ tall: tall(480), rows: 4, usual: 92 })).toBe(58);
    expect(paintingHeight({ tall: 400, rows: 0, usual: 92 })).toBe(92);
  });
});

describe("heroDrop", () => {
  it("drops the words less in a shorter window", () => {
    expect(heroDrop(tall(568))).toBe(60);
    expect(heroDrop(tall(844))).toBe(170);
    expect(heroDrop(780)).toBe(80);
  });
});

describe("the lines around the paintings", () => {
  const room = 320 / SMALL - 48;

  it("counts a name's lines between its words", () => {
    expect(wordLines("A Shadow of the Past", 24, room)).toBe(1);
    expect(wordLines("The Passing of the Grey Company", 24, room)).toBe(2);
    expect(wordLines("", 24, room)).toBe(1);
  });

  it("takes a second line of the next stop's name off the paintings, which still hold a name", () => {
    const at = (next: string) => paintingHeight({ tall: tall(568), rows: 2, usual: 92, inset: 14, extra: extraLines({ title: "Fellowship of the Ring", next, room }) });
    expect(at("A Shadow of the Past") - at("The Passing of the Grey Company")).toBe(14);
    expect(at("The Passing of the Grey Company")).toBeGreaterThanOrEqual(58);
  });

  it("adds a line over the title and a third line of it", () => {
    expect(extraLines({ title: "Mirkwood", overline: true, room })).toBe(16);
    expect(extraLines({ title: "The very long name of a campaign that never ends", room })).toBeGreaterThanOrEqual(40);
  });
});
