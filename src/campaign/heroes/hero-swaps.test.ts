import { describe, expect, it } from "vitest";

import { swapBar, swappedFor, swappedHeroes, withoutSwap, withSwap, type SwapTable } from "./hero-swaps.ts";

const NAMES: Record<string, string> = { a: "Aragorn", b: "Legolas", c: "Gimli", d: "Elfhelm", e: "Eowyn", f: "Frodo Baggins", g: "Gimli", h: "Bilbo Baggins" };
const nameOf = (code: string) => NAMES[code] ?? code;

describe("swappedHeroes", () => {
  it("keeps the deck's heroes with no swap", () => {
    expect(swappedHeroes(["a", "b", "c"], undefined, 0)).toEqual(["a", "b", "c"]);
  });

  it("plays a swap in place of the hero it replaces, for its own seat only", () => {
    const swaps = [{ seat: 0, out: "c", in: "d" }];
    expect(swappedHeroes(["a", "b", "c"], swaps, 0)).toEqual(["a", "b", "d"]);
    expect(swappedHeroes(["a", "b", "c"], swaps, 1)).toEqual(["a", "b", "c"]);
  });

  it("follows a replacement that was replaced in turn, and ends a chain that comes back on the hero it came back to", () => {
    expect(swappedHeroes(["c"], [{ seat: 0, out: "c", in: "d" }, { seat: 0, out: "d", in: "e" }], 0)).toEqual(["e"]);
    expect(swappedHeroes(["c"], [{ seat: 0, out: "c", in: "d" }, { seat: 0, out: "d", in: "c" }], 0)).toEqual(["c"]);
    const traded = withSwap(withSwap(withSwap([], { seat: 0, out: "c", in: "d" }), { seat: 0, out: "d", in: "e" }), { seat: 0, out: "e", in: "c" });
    expect(swappedHeroes(["c"], traded, 0)).toEqual(["c"]);
  });

  it("does not swap to a hero the deck already holds", () => {
    expect(swappedHeroes(["c", "d"], [{ seat: 0, out: "c", in: "d" }], 0)).toEqual(["c", "d"]);
  });
});

describe("withSwap and withoutSwap", () => {
  it("replaces an earlier swap of the same hero", () => {
    expect(withSwap([{ seat: 0, out: "c", in: "d" }], { seat: 0, out: "c", in: "e" })).toEqual([{ seat: 0, out: "c", in: "e" }]);
  });

  it("removes the swap a trade back undoes", () => {
    expect(withSwap([{ seat: 0, out: "c", in: "d" }], { seat: 0, out: "d", in: "c" })).toEqual([]);
  });

  it("removes the swap that brought a hero in, and names the hero it stands for", () => {
    const swaps = [{ seat: 0, out: "c", in: "d" }, { seat: 1, out: "b", in: "e" }];
    expect(swappedFor(swaps, 0, "d")).toBe("c");
    expect(swappedFor(swaps, 0, "a")).toBeNull();
    expect(withoutSwap(swaps, 0, "d")).toEqual([{ seat: 1, out: "b", in: "e" }]);
  });
});

describe("swapBar", () => {
  const table: SwapTable = { out: "c", parties: [["a", "b", "c"], ["e"]], seat: 0, fallen: ["c"], nameOf };
  const hero = (code: string, sphereCode: string | null = "tactics") => ({ code, name: nameOf(code), sphereCode });

  it("offers a hero no rule bars", () => {
    expect(swapBar(hero("d"), table)).toBeNull();
  });

  it("bars a hero whose name fell, is at the table or is the one replaced", () => {
    expect(swapBar(hero("g"), table)).toBe("Fell in this campaign");
    expect(swapBar(hero("e"), table)).toBe("Seat 2 plays this hero");
    expect(swapBar(hero("b"), { ...table, fallen: [] })).toBe("Already in the party");
    expect(swapBar(hero("g"), { ...table, fallen: [] })).toBe("Same name as the hero you replace");
    expect(swapBar(hero("c"), table)).toBe("The hero you replace");
  });

  it("bars the saga spheres, which have slots of their own", () => {
    expect(swapBar(hero("f", "fellowship"), table)).toBe("Fellowship heroes take the Ring-bearer's place only");
    expect(swapBar(hero("h", "baggins"), table)).toBe("Only in its Hobbit box");
  });
});
