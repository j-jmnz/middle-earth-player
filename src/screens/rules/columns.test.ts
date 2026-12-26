import { describe, expect, it } from "vitest";

import { rulesColumns } from "./columns.ts";

describe("rulesColumns", () => {
  // The room at 1280, 1440 and 1920 points: less the 200 pt sidebar and the 24 pt inset on each side.
  it("fits three columns in every large window, the reading pane at least 400", () => {
    for (const width of [1032, 1192, 1672]) {
      const columns = rulesColumns(width, 1);
      expect(columns).not.toBeNull();
      expect(columns && columns.books + columns.list + columns.main + 2 * columns.gap).toBeLessThanOrEqual(width);
      expect(columns && columns.main).toBeGreaterThanOrEqual(400);
    }
  });

  it("gives nothing while unmeasured or too narrow", () => {
    expect(rulesColumns(0, 1)).toBeNull();
    expect(rulesColumns(900, 1)).toBeNull();
    expect(rulesColumns(1032, 1.5)).toBeNull();
  });
});
