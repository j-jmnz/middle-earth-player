// A fan-made source's Card pictures row on the web app's Scenarios tab (source-pictures.ts): its campaigns as one row.
import { describe, expect, it } from "vitest";

import { campaignsOf, keepOfAll, sumRows } from "./source-pictures";

describe("a source's pictures as one row", () => {
  it("lists the source's campaigns in the build's order", () => {
    expect(campaignsOf({ a: "alep", b: "other", c: "alep" }, "alep")).toEqual(["a", "c"]);
    expect(campaignsOf({}, "alep")).toEqual([]);
  });

  it("sums its campaigns' counts", () => {
    const row = sumRows("source-alep", [
      { id: "a", held: 1, total: 3, heldBytes: 10, totalBytes: 30, wanted: 2 },
      { id: "c", held: 2, total: 2, heldBytes: 20, totalBytes: 20, wanted: 0 },
    ]);
    expect(row).toEqual({ id: "source-alep", held: 3, total: 5, heldBytes: 30, totalBytes: 50, wanted: 2 });
    expect(sumRows("none", [])).toEqual({ id: "none", held: 0, total: 0, heldBytes: 0, totalBytes: 0, wanted: 0 });
  });

  it("is kept while any campaign is, stopped while one is stopped and none is kept", () => {
    expect(keepOfAll(["none", "stopped", "kept"])).toBe("kept");
    expect(keepOfAll(["none", "stopped"])).toBe("stopped");
    expect(keepOfAll(["none"])).toBe("none");
    expect(keepOfAll([])).toBe("none");
  });
});
