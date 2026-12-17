import { describe, expect, it } from "vitest";

import { placeOf } from "./run-menu-place";

// A phone page under a 50 pt top inset, and a desktop page right of a 77 pt side rail.
const phone = { x: 0, y: 50, width: 390, height: 724 };
const desktop = { x: 77, y: 0, width: 1363, height: 900 };

describe("placeOf", () => {
  it("hangs the menu under its button, right edges level", () => {
    expect(placeOf({ x: 330, y: 600, width: 44, height: 44 }, phone, 108)).toEqual({ top: 598, right: 16 });
  });

  it("subtracts the layer's own frame", () => {
    expect(placeOf({ x: 1170, y: 140, width: 44, height: 44 }, desktop, 108)).toEqual({ top: 188, right: 226 });
  });

  it("stands over the button when it would run past the layer's foot", () => {
    expect(placeOf({ x: 330, y: 700, width: 44, height: 44 }, phone, 108)).toEqual({ bottom: 78, right: 16 });
  });
});
