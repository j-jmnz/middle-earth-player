import { describe, expect, it } from "vitest";

import { marksWidth, trailWidth } from "./marks-width";

describe("the room the bar keeps beside the menu button", () => {
  it("is nothing with no marks and no pill, and the pill's own width and gap with a pill alone", () => {
    expect(trailWidth(false, 0, false)).toBe(0);
    expect(trailWidth(false, 0, true)).toBe(68);
  });

  it("grows with the words, and a seat with one spectator and a pill still leaves a 667 point bar its rail", () => {
    expect(marksWidth(true, 3)).toBeGreaterThan(marksWidth(true, 0));
    // The right zone of a 667 point bar is about 215 points: the menu button (44), the pill and one mark fit.
    expect(44 + trailWidth(false, 1, true)).toBeLessThan(215);
  });
});
