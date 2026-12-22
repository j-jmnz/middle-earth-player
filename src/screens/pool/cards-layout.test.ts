import { describe, expect, it } from "vitest";

import { dockedFilters } from "./cards-layout";

// The row is the window less the 200 sidebar and the 24 inset on each side.
const room = (window: number) => window - 200 - 48;

describe("the docked filters of the Cards tab", () => {
  it("dock once the pool keeps 400 between the columns", () => {
    expect(dockedFilters(room(1440), true)).toBe(true);
    expect(dockedFilters(room(1920), true)).toBe(true);
    expect(dockedFilters(room(1280), true)).toBe(false);
  });

  it("never dock outside a large window", () => {
    expect(dockedFilters(1600, false)).toBe(false);
  });

  it("are measured at the UI scale", () => {
    expect(dockedFilters(room(1440) * 1.5, true, 1.5)).toBe(true);
    expect(dockedFilters(room(1440), true, 1.5)).toBe(false);
  });
});
