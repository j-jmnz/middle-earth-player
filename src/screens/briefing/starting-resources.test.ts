import { describe, expect, it } from "vitest";

import { dealtStartingResources, shownStartingResources } from "./starting-resources";

describe("the briefing's starting resources choice", () => {
  it("shows nothing while the setting is off or at Nightmare", () => {
    expect(shownStartingResources(false, "Easy", 3)).toBeUndefined();
    expect(shownStartingResources(true, "Nightmare", 3)).toBeUndefined();
  });

  it("shows nothing at an online table, which deals the printed number", () => {
    expect(shownStartingResources(true, "Easy", 3, true)).toBeUndefined();
    expect(shownStartingResources(true, "Normal", 2, true)).toBeUndefined();
    expect(shownStartingResources(true, "Normal", 2, false)).toBe(2);
  });

  it("starts at the printed number and keeps a pick the difficulty allows", () => {
    expect(shownStartingResources(true, "Easy", null)).toBe(1);
    expect(shownStartingResources(true, "Normal", null)).toBe(0);
    expect(shownStartingResources(true, "Normal", 2)).toBe(2);
    expect(shownStartingResources(true, "Easy", 0)).toBe(1);
  });

  it("deals a number only when it is not the printed one", () => {
    expect(dealtStartingResources(undefined, "Easy")).toBeUndefined();
    expect(dealtStartingResources(1, "Easy")).toBeUndefined();
    expect(dealtStartingResources(0, "Normal")).toBeUndefined();
    expect(dealtStartingResources(3, "Easy")).toBe(3);
    expect(dealtStartingResources(1, "Normal")).toBe(1);
  });
});
