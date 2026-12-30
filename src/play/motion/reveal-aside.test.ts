// Where the views beside a revealed card stand (docs/design-system-table.md, Motion, Reveal).
import { describe, expect, it } from "vitest";

import { touchSlop } from "../../ui/ui-scale.ts";

import { asideOf, stopHoldingClear } from "./reveal-aside.ts";

describe("asideOf", () => {
  it("stands 12 pt right of the card, as wide as it wants where the room allows, in the band above the hand", () => {
    expect(asideOf({ x: 400, w: 200 }, 1100, 600, 300, 180, 1)).toEqual({ x: 512, width: 300, top: 8, bottom: 592 });
  });

  it("narrows to the room on the right of a phone's table, and never reaches the command column", () => {
    // An 844 x 390 phone: the canvas stops at 604, where the command column begins.
    const aside = asideOf({ x: 302, w: 150 }, 604, 340, 300, 180, 1);
    expect(aside.x).toBe(389);
    expect(aside.x + aside.width).toBeLessThanOrEqual(596);
    expect(aside.width).toBe(207);
  });

  it("goes to the card's left when the right has less room than it needs and the left has more", () => {
    const aside = asideOf({ x: 500, w: 200 }, 700, 600, 300, 180, 1);
    expect(aside.x + aside.width).toBe(388);
    expect(aside.width).toBe(300);
  });
});

describe("stopHoldingClear", () => {
  it("lowers the Stop holding line at Small, where its 44 pt hit slop would reach the Continue, and not at Medium", () => {
    // Small (0.875): a 28 pt line needs 8 pt of slop on each side, 1 pt more than the 7 pt gap.
    const small = 0.875;
    expect(stopHoldingClear(touchSlop(small, 32 * small), 8 * small)).toBeCloseTo(1);
    expect(stopHoldingClear(touchSlop(1, 32), 8)).toBe(0);
  });

  it("starts its band under the shared row where the dock stands at that row's end", () => {
    const aside = asideOf({ x: 400, w: 200 }, 1100, 600, 300, 180, 1, 206);
    expect(aside.top).toBe(214);
    expect(aside.bottom).toBe(592);
  });
});
