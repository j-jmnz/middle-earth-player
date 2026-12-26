// The title check (scripts/build/upscale/title.ts): the band boxes, the normalising, the edit distances and the rule that keeps the upscaled picture or the plain one.
import { describe, expect, it } from "vitest";

import { BANDS, MAX_AI_DISTANCE, bandOf, bandPixels, bestReading, choosePicture, editDistance, normalizeTitle, titleDistance } from "./title.ts";

describe("the bands", () => {
  it("has one for each type with a title the site names, and none for a player side quest, a contract or a campaign card", () => {
    expect(Object.keys(BANDS).sort()).toEqual(["ally", "attachment", "encounter-side-quest", "enemy", "event", "hero", "location", "objective", "quest", "ship-enemy", "ship-objective", "treachery"]);
    for (const type of ["player-side-quest", "contract", "campaign"]) expect(bandOf(type)).toBeUndefined();
  });

  it("holds every box inside the picture and turns the event's up", () => {
    for (const band of Object.values(BANDS)) {
      expect(band.x0).toBeGreaterThanOrEqual(0);
      expect(band.x1).toBeLessThanOrEqual(1);
      expect(band.y1).toBeGreaterThan(band.y0);
    }
    expect([BANDS.event?.turn, BANDS.treachery?.turn]).toEqual([90, 90]);
    expect(bandPixels({ x0: 0.5, y0: 0.5, x1: 1, y1: 1 }, 101, 201)).toEqual({ left: 50, top: 100, width: 51, height: 101 });
    expect(bandPixels({ x0: 0.2, y0: 0.6, x1: 0.9, y1: 0.635 }, 840, 1200)).toMatchObject({ left: 168, top: 720 });
  });
});

describe("comparing a title", () => {
  it("folds case, accents, spaces and punctuation", () => {
    expect(normalizeTitle("Águilas de las Montañas Nubladas")).toBe("AGUILASDELASMONTANASNUBLADAS");
    expect(normalizeTitle("¡ÁGUILAS dE LAS-MONTAÑAS  NUBLADAS!")).toBe("AGUILASDELASMONTANASNUBLADAS");
  });

  it("measures the edit distance", () => {
    expect(editDistance("", "abc")).toBe(3);
    expect(editDistance("kitten", "sitting")).toBe(3);
    expect(editDistance("same", "same")).toBe(0);
  });

  it("counts a wrong, lost or extra letter inside the title but not a stray mark at either end", () => {
    expect(titleDistance("D LLEVANDO LA CUENTA —'", "Llevando la Cuenta")).toBe(0);
    expect(titleDistance("¡ÁGUILAS DE LAS MONTAÑAS NUOBLADAS AD,", "Águilas de las Montañas Nubladas")).toBe(1);
    expect(titleDistance("ÁGUILAS DE LAS MONTAÑAS NUBLADS", "Águilas de las Montañas Nubladas")).toBe(1);
    expect(titleDistance("", "Vilya")).toBe(5);
  });

  it("picks the reading closest to the name", () => {
    expect(bestReading(["xx", "VILYA", "VILA"], "Vilya")).toEqual({ text: "VILYA", distance: 0 });
    expect(bestReading([], "Vilya")).toEqual({ text: "", distance: 5 });
  });
});

describe("the choice", () => {
  const name = "Águilas de las Montañas Nubladas";

  it("keeps the upscaled picture when its title is as close as the plain one's and within the limit", () => {
    expect(choosePicture(name, { ai: "AGUILAS DE LAS MONTANAS NUBLADAS", plain: "AGUILAS DE LAS MONTANAS NUBLADAS" })).toMatchObject({ chosen: "ai", aiDistance: 0, plainDistance: 0 });
    expect(choosePicture(name, { ai: "AGUILAS DE LAS MONTANAS NUBLADAS", plain: "AGUILAS DE LAS MONTANAS NUBLADS" })).toMatchObject({ chosen: "ai" });
    expect(MAX_AI_DISTANCE).toBe(1);
  });

  it("keeps the plain picture when the upscaled title reads further from the name", () => {
    expect(choosePicture(name, { ai: "AGUILAS DE LAS MONTANAS NUOBLADAS", plain: "AGUILAS DE LAS MONTANAS NUBLADAS" })).toMatchObject({ chosen: "plain", aiDistance: 1, plainDistance: 0, reason: "the upscaled title reads further from the name" });
  });

  it("keeps the plain picture when the upscaled title is far from the name even if the plain one is no closer", () => {
    expect(choosePicture(name, { ai: "XXX", plain: "YYY" })).toMatchObject({ chosen: "plain", reason: "the upscaled title is too far from the name" });
  });

  it("keeps the plain picture with no name, or no band to read", () => {
    expect(choosePicture(undefined, { ai: "A", plain: "A" })).toEqual({ chosen: "plain", reason: "no name", aiDistance: null, plainDistance: null });
    expect(choosePicture(name, null)).toMatchObject({ chosen: "plain", reason: "no title band for the card's type" });
  });
});
