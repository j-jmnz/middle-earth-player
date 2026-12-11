// The grid of feat cells for a column (grid-fit.ts): the size class's columns and seat, lowered when the column is narrow.
import { describe, expect, it } from "vitest";

import { gridFit } from "./grid-fit";

describe("the grid of feat cells", () => {
  it("is three cells and a 92 seat on a phone, four and 108 in a medium window, five and 120 in an expanded one", () => {
    expect(gridFit(342, "compact")).toMatchObject({ columns: 3, seat: 92, name: 12 });
    expect(gridFit(640, "medium")).toMatchObject({ columns: 4, seat: 108, name: 13 });
    expect(gridFit(820, "expanded")).toMatchObject({ columns: 5, seat: 120, name: 14 });
  });

  it("keeps three cells on a narrow phone, with a smaller seat", () => {
    const fit = gridFit(272, "compact");
    expect(fit.columns).toBe(3);
    expect(fit.seat).toBeLessThan(92);
    expect(fit.seat * 3).toBeLessThanOrEqual(272);
  });

  it("drops columns in a narrow pane, never under three", () => {
    expect(gridFit(480, "expanded").columns).toBe(4);
    expect(gridFit(300, "expanded").columns).toBe(3);
  });

  it("takes the class's numbers before the column is measured", () => {
    expect(gridFit(0, "medium")).toMatchObject({ columns: 4, seat: 108 });
  });
});
