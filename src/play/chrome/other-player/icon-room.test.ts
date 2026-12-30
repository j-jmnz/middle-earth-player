import { describe, expect, it } from "vitest";

import { DIAL_GAP, DIAL_LABEL_GAP, DIAL_PAD } from "../top-bar-layout.ts";
import { iconRoom } from "./icon-room.ts";

// How far the target reaches back from the start of the icon's room: over the dial's own end pad and its label, or its ring.
const back = (room: ReturnType<typeof iconRoom>) => room.target - room.width - room.over;

describe("the icon beside the other player's dial (issue 758)", () => {
  it("is 16 points on a phone and 20 in a taller window, with a target of 44", () => {
    expect(iconRoom({ short: true, captioned: false, s: 1 })).toMatchObject({ icon: 16, width: 20, target: 44 });
    expect(iconRoom({ short: false, captioned: false, s: 1 })).toMatchObject({ icon: 20, width: 24, target: 44 });
    expect(iconRoom({ short: true, captioned: false, s: 0.875 }).target).toBe(44);
  });

  it("covers the label and stays off the ring, and never reaches the next dial", () => {
    // "P1" is 13 points wide at label size.
    for (const short of [true, false]) expect(back(iconRoom({ short, captioned: false, s: 1 }))).toBeLessThanOrEqual(DIAL_PAD + 13 + DIAL_LABEL_GAP);
    expect(back(iconRoom({ short: true, captioned: true, s: 1 }))).toBeLessThanOrEqual(DIAL_PAD + 4);
    for (const s of [0.875, 1, 1.15, 1.3]) expect(iconRoom({ short: true, captioned: false, s }).over).toBeLessThanOrEqual(DIAL_GAP * s);
  });
});
