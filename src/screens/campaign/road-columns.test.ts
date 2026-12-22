// The path's road columns (docs/design-system.md, Campaign path).
import { describe, expect, it } from "vitest";

import { roadColumns, WIDE_STEP } from "./road-columns";

describe("road columns", () => {
  it("wanders only where a stop clears the name under the one before it", () => {
    expect(roadColumns(640, 140, true).wandering).toBe(true);
    expect(roadColumns(470, 140, true)).toEqual({ columns: [0.27, 0.73], wandering: false });
    expect(roadColumns(900, 160, false).wandering).toBe(false);
  });

  it("keeps every neighbouring pair of the wandering line, and its repeat, a step apart", () => {
    const { columns } = roadColumns(1000, 140, true);
    for (const [at, x] of columns.entries()) expect(Math.abs(columns[(at + 1) % columns.length]! - x)).toBeGreaterThanOrEqual(WIDE_STEP - 1e-9);
  });
});
