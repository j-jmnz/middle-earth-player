// The interface size a profile with none stored starts at (default-scale.ts): by the screen, and on the desktop by the window.
import { describe, expect, it } from "vitest";

import { defaultUiScale, handheldUiScale, hasStoredScale, screenUiScale } from "./default-scale.ts";

describe("defaultUiScale", () => {
  it("starts a large window at Large and a very large one at Extra large", () => {
    expect(defaultUiScale(844, 390)).toBe("medium");
    expect(defaultUiScale(1280, 720)).toBe("medium");
    expect(defaultUiScale(1600, 900)).toBe("large");
    expect(defaultUiScale(1920, 1080)).toBe("large");
    expect(defaultUiScale(2400, 1350)).toBe("xlarge");
    expect(defaultUiScale(3840, 2160)).toBe("xlarge");
  });

  it("needs both sides, so a wide, short window stays smaller", () => {
    expect(defaultUiScale(2560, 800)).toBe("medium");
    expect(defaultUiScale(3000, 1000)).toBe("large");
  });
});

describe("screenUiScale", () => {
  it("starts a phone at Small, whichever way it is held, and a tablet or a computer at Medium", () => {
    expect(screenUiScale(390, 844)).toBe("small");
    expect(screenUiScale(932, 430)).toBe("small");
    expect(screenUiScale(600, 960)).toBe("medium");
    expect(screenUiScale(1180, 820)).toBe("medium");
    expect(screenUiScale(1920, 1080)).toBe("medium");
  });
});

describe("hasStoredScale", () => {
  it("is true only for settings that hold a valid interface size", () => {
    expect(hasStoredScale({ uiScale: "medium" })).toBe(true);
    expect(hasStoredScale({ uiScale: "small" })).toBe(true);
    expect(hasStoredScale({ theme: "dark" })).toBe(false);
    expect(hasStoredScale({ uiScale: "huge" })).toBe(false);
    expect(hasStoredScale(null)).toBe(false);
  });
});

describe("handheldUiScale", () => {
  it("is one step over the window's own, never past Extra large", () => {
    // A Steam Deck, a ROG Ally at 150% and a Legion Go at 200%; then one with no scaling set.
    expect(handheldUiScale(1280, 800)).toBe("large");
    expect(handheldUiScale(1280, 720)).toBe("large");
    expect(handheldUiScale(1920, 1080)).toBe("xlarge");
    expect(handheldUiScale(2560, 1600)).toBe("xlarge");
  });
});
