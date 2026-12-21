import { describe, expect, it } from "vitest";

import { dealtStartingResources, shownStartingResources } from "./starting-resources";

describe("the briefing's starting resources choice", () => {
  it("shows nothing while the setting is off or at Nightmare", () => {
    expect(shownStartingResources(false, "Easy", 3)).toBeUndefined();
    expect(shownStartingResources(true, "Nightmare", 3)).toBeUndefined();
  });

  it("shows and deals the pick for an online table as for any other game", () => {
    // The standalone briefing hands the dealt number to Open table, which sends it in the room's opening (campaign/online/config.ts, `openSpecOf`).
    expect(dealtStartingResources(shownStartingResources(true, "Easy", 3), "Easy")).toBe(3);
    expect(dealtStartingResources(shownStartingResources(true, "Normal", 2), "Normal")).toBe(2);
    expect(dealtStartingResources(shownStartingResources(true, "Normal", 0), "Normal")).toBeUndefined();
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
