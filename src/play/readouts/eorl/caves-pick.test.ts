import { describe, expect, it } from "vitest";

import { cavesPick, pickedPair } from "./caves-pick.ts";

const CELLS = ["a", "b", "c", "d"];

describe("the Caves Map's pick", () => {
  it("offers a tile for each cave option and answers with the option's own id", () => {
    expect(cavesPick(["b", "d"], CELLS)).toEqual({ kind: "cave", options: new Map([["b", "b"], ["d", "d"]]) });
  });

  it("offers a tile for each cave of a swap, with the option for each pair and the pass", () => {
    const pick = cavesPick(["swap:a:b", "swap:b:c", "pass"], CELLS);
    expect(pick?.kind).toBe("pair");
    if (pick?.kind !== "pair") return;
    expect([...pick.pairs.keys()]).toEqual(["a", "b", "c"]);
    expect(pick.pairs.get("b")?.get("a")).toBe("swap:a:b");
    expect(pick.pairs.get("b")?.get("c")).toBe("swap:b:c");
    expect(pick.pass).toBe("pass");
  });

  it("offers nothing for a question that is not about caves", () => {
    expect(cavesPick(["seat:0", "seat:1"], CELLS)).toBeNull();
    expect(cavesPick(["x", "y"], CELLS)).toBeNull();
  });

  it("reads the two caves of the swap picked", () => {
    expect(pickedPair(["swap:a:c"])).toEqual(["a", "c"]);
    expect(pickedPair(["pass"])).toEqual([]);
  });
});
