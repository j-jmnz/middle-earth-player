import { describe, expect, it } from "vitest";

import { COLUMN_GAP, DETAIL_PANE, FILTER_COLUMN, dockedFilters } from "./cards-layout";
import { poolColumns } from "./grid";

// The row is the window less the 200 sidebar and the 24 inset on each side.
const room = (window: number) => window - 200 - 48;

describe("the docked filters of the Cards tab", () => {
  it("dock once the grid keeps five columns between the columns", () => {
    expect(dockedFilters(room(1600), true)).toBe(true);
    expect(dockedFilters(room(1920), true)).toBe(true);
    expect(dockedFilters(room(1440), true)).toBe(false);
    expect(dockedFilters(room(1280), true)).toBe(false);
  });

  it("never leave the grid fewer columns than a 1280 window shows without them", () => {
    const undocked = (window: number) => poolColumns(room(window) - DETAIL_PANE - COLUMN_GAP, false);
    for (let window = 1280; window <= 2560; window += 8) {
      const columns = dockedFilters(room(window), true) ? poolColumns(room(window) - DETAIL_PANE - FILTER_COLUMN - 2 * COLUMN_GAP, false) : undocked(window);
      expect(columns).toBeGreaterThanOrEqual(undocked(1280));
    }
  });

  it("never dock outside a large window", () => {
    expect(dockedFilters(1600, false)).toBe(false);
  });

  it("are measured at the UI scale", () => {
    expect(dockedFilters(room(1600) * 1.5, true, 1.5)).toBe(true);
    expect(dockedFilters(room(1600), true, 1.5)).toBe(false);
  });
});
