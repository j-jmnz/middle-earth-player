// The dock of the table that shows both players (docs/design-system-table.md, Both players).
import { describe, expect, it } from "vitest";

import { dockStrip, stripGround, stripRoom, stripTitle } from "./strip.ts";
import { tableTokens as t } from "../../../ui/tokens.ts";

describe("the dock at the end of the shared row", () => {
  it("shares the row with the last move's line, and gives it all to an open choice", () => {
    const strip = dockStrip({ row: 200, canvas: 700, hasMove: true }, 1);
    expect(strip.move).toBeGreaterThan(0);
    expect(stripRoom(strip, false) + strip.move).toBe(200);
    expect(stripRoom(strip, true)).toBe(strip.most);
    expect(dockStrip({ row: 200, canvas: 700, hasMove: false }, 1).move).toBe(0);
  });

  it("grows down over a half and leaves the hands in sight", () => {
    const strip = dockStrip({ row: 200, canvas: 585, hasMove: false }, 1);
    expect(strip.most).toBeGreaterThan(strip.row);
    expect(strip.most).toBeLessThan(585 * 0.7);
  });

  it("has a ground of its own only where it covers a half", () => {
    const strip = dockStrip({ row: 200, canvas: 700, hasMove: true }, 1);
    expect(stripGround(strip, 206 - strip.move, false, 1, t)).toBeNull();
    expect(stripGround(strip, 200, false, 1, t)).not.toBeNull();
    expect(stripGround(strip, 120, true, 1, t)).not.toBeNull();
  });

  it("gives a cut title two smaller lines where they fit, and one small line where they do not", () => {
    expect(stripTitle(30, 1, 1)).toEqual({ size: "text-body", lines: 2 });
    expect(stripTitle(20, 1, 1)).toEqual({ size: "text-label", lines: 1 });
    expect(stripTitle(30, 1, 1.4)).toEqual({ size: "text-label", lines: 1 });
  });
});
