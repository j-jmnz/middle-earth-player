// The interface size a handheld PC starts at (handheld-scale.ts).
import { describe, expect, it } from "vitest";

import { handheldUiScale } from "./handheld-scale.ts";

describe("handheldUiScale", () => {
  it("is one step over the window's own, never past Extra large", () => {
    // A Steam Deck, a ROG Ally at 150% and a Legion Go at 200%; then one with no scaling set.
    expect(handheldUiScale(1280, 800)).toBe("large");
    expect(handheldUiScale(1280, 720)).toBe("large");
    expect(handheldUiScale(1920, 1080)).toBe("xlarge");
    expect(handheldUiScale(2560, 1600)).toBe("xlarge");
  });
});
