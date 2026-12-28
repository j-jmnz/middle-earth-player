import { describe, expect, it } from "vitest";

import { extraLines, heroDrop, isLowHero, lowDrop, lowPaintingHeight, lowTitleExtra, lowTitleRoom, paintingHeight, wordLines } from "./hub-fit.ts";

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

describe("a low hero, on a phone or a handheld on its side", () => {
  it("is a window past compact as low as a phone or a handheld on its side", () => {
    expect(isLowHero("medium", tall(360))).toBe(true);
    expect(isLowHero("expanded", tall(540))).toBe(true);
    expect(isLowHero("compact", tall(568))).toBe(false);
    expect(isLowHero("expanded", 744)).toBe(false);
    expect(isLowHero("expanded", 650)).toBe(false);
  });

  it("starts its words right under the head in a short window, and lower in a taller one", () => {
    expect(lowDrop(tall(390))).toBe(8);
    expect(lowDrop(tall(540))).toBeGreaterThan(60);
  });

  it("gives the paintings the height the words and Resume leave", () => {
    const low = lowPaintingHeight({ tall: tall(360), rows: 1, usual: 180 });
    expect(low).toBeGreaterThanOrEqual(92);
    expect(lowPaintingHeight({ tall: tall(411), rows: 1, usual: 180 })).toBeGreaterThan(low);
    expect(lowPaintingHeight({ tall: 479, rows: 1, usual: 180 })).toBeLessThanOrEqual(180);
  });

  it("takes a second line of the title off them, and never goes under their marks and a name", () => {
    expect(lowTitleExtra({ title: "Fellowship of the Ring", room: 600 })).toBe(0);
    expect(lowTitleExtra({ title: "Fellowship of the Ring", room: 400 })).toBe(40);
    expect(lowTitleExtra({ title: "Mirkwood", overline: true, room: 400 })).toBe(16);
    expect(lowPaintingHeight({ tall: tall(360), rows: 2, usual: 130 })).toBe(52);
    expect(lowPaintingHeight({ tall: tall(320), rows: 2, usual: 130 })).toBe(46);
    expect(lowPaintingHeight({ tall: tall(360), rows: 0, usual: 180 })).toBe(180);
  });
});

describe("a low hero with no room for its paintings", () => {
  it("leaves them out, so Resume stays on the first screen at a large text size", () => {
    expect(lowPaintingHeight({ tall: tall(360, 1.3), rows: 1, usual: 180 })).toBe(0);
    expect(lowPaintingHeight({ tall: tall(360, 1.15), rows: 2, usual: 130 })).toBe(0);
    expect(lowPaintingHeight({ tall: 360, rows: 2, usual: 130 })).toBe(46);
  });
});

describe("lowTitleRoom", () => {
  it("is the hero's column where the other journeys can stand beside it, else a reading column", () => {
    expect(lowTitleRoom("expanded", 964)).toBe(444);
    expect(lowTitleRoom("expanded", 846)).toBe(640);
    expect(lowTitleRoom("medium", 640)).toBe(504);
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
