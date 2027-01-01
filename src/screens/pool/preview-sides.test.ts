// The large view's cards for a list screen (preview-sides.ts): side B's entry is marked, so the Spanish words are side B's too.
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { describe, expect, it } from "vitest";

import { temporaryCatalog } from "../../../test/harness/temp-catalog.ts";
import { previewSides } from "./preview-sides.ts";

const catalog = drizzle(new Database(temporaryCatalog(), { readonly: true })) as unknown as Parameters<typeof previewSides>[0];

describe("previewSides", () => {
  it("says side B on side B's card and not on side A's", () => {
    const [a, b] = previewSides(catalog, [{ code: "03074", side: "A" }, { code: "03074", side: "B" }]);
    expect(a).not.toHaveProperty("side");
    expect(b?.side).toBe("B");
  });
});
