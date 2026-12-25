// The mats a bundle offers and the picture a table draws (docs/design-system.md, Backdrops, Playmats).
import { describe, expect, it } from "vitest";

import { isMatFile, MAT_TONES, matAsset, matFile, matsIn, matToneOf, PLAYMATS, type MatFiles } from "./playmats.ts";

const both: MatFiles = { "hobbit-dark": 7, "hobbit-light": 8, "fellowship-dark": 1, "fellowship-light": 2 };

describe("the playmats a bundle carries", () => {
  it("names a file for each mat in each tone, and knows no other", () => {
    expect(PLAYMATS.flatMap((mat) => MAT_TONES.map((tone) => matFile(mat, tone))).every(isMatFile)).toBe(true);
    for (const name of ["hobbit", "hobbit-dim", "shire-dark", ".gitkeep"]) expect(isMatFile(name), name).toBe(false);
  });

  it("offers the mats packed in both tones, in the list's order, and none in a bundle without them", () => {
    expect(matsIn(both)).toEqual(["fellowship", "hobbit"]);
    expect(matsIn({ ...both, "black-riders-dark": 9 })).toEqual(["fellowship", "hobbit"]);
    expect(matsIn({})).toEqual([]);
  });

  it("draws the chosen mat in the theme's tone, and the theme's own background for a mat the bundle does not carry", () => {
    expect(matAsset(both, "hobbit", "dark")).toBe(7);
    expect(matAsset(both, "hobbit", "light")).toBe(8);
    expect(matAsset(both, "hobbit", matToneOf.mordor)).toBe(7);
    expect(matAsset(both, "theme", "dark")).toBeNull();
    expect(matAsset(both, "on-the-doorstep", "dark")).toBeNull();
    expect(matAsset({}, "hobbit", "dark")).toBeNull();
  });
});
