import { describe, expect, it } from "vitest";

import { steadied } from "./steady.ts";

describe("steadied", () => {
  it("holds a height through a point of rounding, up or down, and takes any real change", () => {
    // One dock, 209.33 whole or 181.67 with a row of 27.67 counted back: 209 and 182 + 28.
    expect(steadied(Math.round(209.33), Math.round(181.67) + Math.round(27.67))).toBe(209);
    expect(steadied(209, 208)).toBe(209);
    expect(steadied(209, 211)).toBe(211);
    expect(steadied(209, 207)).toBe(207);
  });

  it("does not drift: a height that creeps is taken once it has left the one held", () => {
    expect([210, 211, 212].reduce(steadied, 209)).toBe(211);
  });
});
