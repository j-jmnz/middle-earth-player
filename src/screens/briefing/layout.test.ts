import { describe, expect, it } from "vitest";

import { coverColumns, coverWidth, lowScene, sceneHeight } from "./layout";

describe("the briefing's low scene", () => {
  it("is a small phone's and a phone's on its side, where the panes are stacked", () => {
    expect(lowScene({ size: "compact", small: true, short: false })).toBe(true);
    expect(lowScene({ size: "medium", small: false, short: true })).toBe(true);
    expect(lowScene({ size: "expanded", small: false, short: true })).toBe(false);
    expect(lowScene({ size: "medium", small: false, short: false })).toBe(false);
  });

  it("is about a third of a short window, so a choice shows between it and the Deal bar", () => {
    expect(sceneHeight({ size: "medium", small: false, short: true, tall: 366 })).toBe(132);
    expect(sceneHeight({ size: "medium", small: false, short: true, tall: 280 })).toBe(120);
    expect(sceneHeight({ size: "compact", small: true, short: false, tall: 640 })).toBe(210);
    expect(sceneHeight({ size: "medium", small: false, short: false, tall: 1000 })).toBe(330);
  });
});

describe("the briefing's seat covers", () => {
  it("shows one cover a row until the pane is 600 wide", () => {
    expect(coverColumns(500)).toBe(1);
    expect(coverColumns(575)).toBe(1);
    expect(coverColumns(576)).toBe(2);
    expect(coverColumns(716)).toBe(2);
  });

  it("measures the pane in logical points, so a larger UI scale needs more room", () => {
    expect(coverColumns(576, 1.15)).toBe(1);
    expect(coverColumns(576 * 1.15, 1.15)).toBe(2);
  });

  it("splits a row of two covers with a 12 point gap", () => {
    expect(coverWidth(500, 1)).toBe(500);
    expect(coverWidth(576, 2)).toBe(282);
    expect(coverWidth(576 * 1.15, 2, 1.15)).toBe(Math.floor((576 * 1.15 - 12 * 1.15) / 2));
  });
});
