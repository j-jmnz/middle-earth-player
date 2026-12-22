// The rail's seven names (all-phases-fit.ts): the line fits the rail with 8 pt clear at each end, at the scale drawn, and is measured with its longest name lit.
import { describe, expect, it } from "vitest";

import { allPhasesFit, longestAt } from "./all-phases-fit.ts";

describe("allPhasesFit", () => {
  it("needs the line and 8 pt at each end, at the UI scale", () => {
    expect(allPhasesFit(516, 500, 1)).toBe(true);
    expect(allPhasesFit(515, 500, 1)).toBe(false);
    expect(allPhasesFit(774, 750, 1.5)).toBe(true);
    expect(allPhasesFit(773, 750, 1.5)).toBe(false);
  });

  it("is false before the line has a width", () => {
    expect(allPhasesFit(2000, 0, 1)).toBe(false);
  });
});

describe("longestAt", () => {
  it("is the first name with the most letters", () => {
    expect(longestAt(["Resource", "Planning", "Quest", "Encounter"])).toBe(3);
    expect(longestAt(["ab", "cd"])).toBe(0);
  });
});
