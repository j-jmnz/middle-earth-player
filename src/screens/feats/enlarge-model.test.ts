// The enlarged badge's geometry and Back rule (enlarge-model.ts): it fills most of the short side up to a cap and leaves room for its name, grows from where the badge stood, and Back closes it before the sheet.
import { describe, expect, it } from "vitest";

import { ITEM_RADIUS } from "../../ui/radius";
import { backCloses, badgeAt, ENLARGED_MAX, ENLARGED_SHARE, enlargedSide, NAME_BLOCK, notifiesClose, seatRadius, startOf } from "./enlarge-model";

describe("the enlarged badge", () => {
  it("fills most of the screen's short side, on a phone upright or on its side", () => {
    expect(enlargedSide(390, 844)).toBe(Math.round(390 * ENLARGED_SHARE));
    expect(enlargedSide(844, 390)).toBe(Math.round(390 * ENLARGED_SHARE));
  });

  it("stops growing on a large screen, where the 512 px file would be drawn soft", () => {
    expect(enlargedSide(1200, 1600)).toBe(ENLARGED_MAX);
  });

  it("leaves the name and the state their room under it, so a phone on its side keeps them off the bottom edge", () => {
    const side = enlargedSide(667, 375, NAME_BLOCK);
    expect(side).toBeLessThan(enlargedSide(667, 375));
    // The badge, the name block and a margin of the share left over fit the height.
    expect(side + NAME_BLOCK).toBeLessThanOrEqual(375 * (1 - (1 - ENLARGED_SHARE) / 2));
    // Upright, where the width is the short side, nothing is taken off.
    expect(enlargedSide(390, 844, NAME_BLOCK)).toBe(enlargedSide(390, 844));
  });

  it("starts at the badge's place and size and ends at its own centre and full size", () => {
    const start = startOf({ x: 100, y: 200, width: 144, height: 144 }, { cx: 195, cy: 380, side: 336 });
    expect(start).toMatchObject({ dx: -23, dy: -108 });
    expect(start.k).toBeCloseTo(144 / 336);
    const first = badgeAt(0, start, true, false);
    expect(first.transform).toEqual([{ translateX: -23 }, { translateY: -108 }, { scale: start.k }]);
    expect(badgeAt(1, start, true, false).transform).toMatchObject([{ translateX: expect.closeTo(0) }, { translateY: expect.closeTo(0) }, { scale: 1 }]);
  });

  it("draws nothing until it is placed, and only fades with reduced motion", () => {
    const start = { dx: 10, dy: 10, k: 0.5 };
    expect(badgeAt(0.5, start, false, false)).toEqual({ opacity: 0 });
    expect(badgeAt(0.5, start, true, true)).toEqual({ opacity: 0.5 });
    expect(badgeAt(2, start, true, true)).toEqual({ opacity: 1 });
  });

  it("keeps the seat's corner in proportion to the badge", () => {
    expect(seatRadius(72)).toBe(ITEM_RADIUS);
    expect(seatRadius(288)).toBe(ITEM_RADIUS * 4);
  });

  it("is closed by Back before the sheet is, and the sheet by Back once it is shut", () => {
    expect(backCloses(true)).toBe("badge");
    expect(backCloses(false)).toBe("sheet");
  });

  it("tells the sheet it closed only when the animation finished and the badge is still there", () => {
    expect(notifiesClose(true, true)).toBe(true);
    expect(notifiesClose(false, true)).toBe(false);
    expect(notifiesClose(true, false)).toBe(false);
  });
});
