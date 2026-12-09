// Shuffle menu music's draw: never the loop heard just before, the only loop when there is one, nothing from an empty bundle.
import { describe, expect, it } from "vitest";

import { shuffleLoop } from "./menu-shuffle.ts";

describe("shuffleLoop", () => {
  it("draws from the loops other than the one heard just before", () => {
    expect(shuffleLoop(["menu", "shire", "nazgul"], "shire", () => 0)).toBe("menu");
    expect(shuffleLoop(["menu", "shire", "nazgul"], "shire", () => 0.99)).toBe("nazgul");
    expect(shuffleLoop(["menu", "shire"], null, () => 0.6)).toBe("shire");
  });

  it("keeps the only loop, and draws none from no loops", () => {
    expect(shuffleLoop(["menu"], "menu")).toBe("menu");
    expect(shuffleLoop([], null)).toBeNull();
  });
});
