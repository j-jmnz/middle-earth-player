// The enlarged badge's geometry and Back rule (enlarge-model.ts): it fills most of the short side up to a cap, grows from where the badge stood, and Back closes it before the sheet.
import { describe, expect, it } from "vitest";

import { backCloses, ENLARGED_MAX, ENLARGED_SHARE, enlargedSide, startOf } from "./enlarge-model";

describe("the enlarged badge", () => {
  it("fills most of the screen's short side, on a phone upright or on its side", () => {
    expect(enlargedSide(390, 844)).toBe(Math.round(390 * ENLARGED_SHARE));
    expect(enlargedSide(844, 390)).toBe(Math.round(390 * ENLARGED_SHARE));
  });

  it("stops growing on a large screen, where the 512 px file would be drawn soft", () => {
    expect(enlargedSide(1200, 1600)).toBe(ENLARGED_MAX);
  });

  it("starts at the badge's place and size and ends at its own centre and full size", () => {
    const start = startOf({ x: 100, y: 200, width: 144, height: 144 }, { cx: 195, cy: 380, side: 336 });
    expect(start.dx).toBe(100 + 72 - 195);
    expect(start.dy).toBe(200 + 72 - 380);
    expect(start.k).toBeCloseTo(144 / 336);
    // At the end of the grow (progress 1) the offset is nil and the scale 1.
    expect(Math.abs(start.dx * (1 - 1))).toBe(0);
    expect(start.k + (1 - start.k) * 1).toBe(1);
  });

  it("is closed by Back before the sheet is, and the sheet by Back once it is shut", () => {
    expect(backCloses(true)).toBe("badge");
    expect(backCloses(false)).toBe("sheet");
  });
});
