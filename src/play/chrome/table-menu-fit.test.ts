// When the table menu takes two columns (table-menu-fit.ts): a small phone always, any other window only when one column would not fit, and never at a text size
// that would cut a half row.
import { describe, expect, it } from "vitest";

import { menuInTwoColumns } from "./table-menu-fit.ts";

// Ten rows of 48 pt, 8 pt before Leave the table and 6 pt of padding: 500 pt in one column.
const menu = { small: false, fontScale: 1, rows: 10, row: 48, gap: 8, pad: 6, heading: 0, maxHeight: 500 };

describe("the table menu's columns", () => {
  it("is one column while it fits, and two when it does not", () => {
    expect(menuInTwoColumns(menu)).toBe(false);
    expect(menuInTwoColumns({ ...menu, maxHeight: 499 })).toBe(true);
    expect(menuInTwoColumns({ ...menu, heading: 27 })).toBe(true);
    expect(menuInTwoColumns({ ...menu, rows: 11 })).toBe(true);
  });

  it("is two columns on a small phone", () => {
    expect(menuInTwoColumns({ ...menu, small: true })).toBe(true);
  });

  it("is one column at a larger text size than a half row holds, and scrolls", () => {
    expect(menuInTwoColumns({ ...menu, maxHeight: 300, fontScale: 1.2 })).toBe(true);
    expect(menuInTwoColumns({ ...menu, maxHeight: 300, fontScale: 1.3 })).toBe(false);
    expect(menuInTwoColumns({ ...menu, small: true, fontScale: 1.3 })).toBe(false);
  });
});
