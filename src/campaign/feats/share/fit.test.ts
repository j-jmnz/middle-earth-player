// Fitting text to a width (fit.ts): a cut falls between words, and a top line wraps to near-equal lines.
import { describe, expect, it } from "vitest";

import { balancedBlock, block, ellipsize } from "./fit.ts";

const w = (text: string) => text.length * 10;

describe("ellipsize", () => {
  it("returns text that fits and cuts one that does not between words", () => {
    expect(ellipsize("one two", 100, w)).toBe("one two");
    expect(ellipsize("Beneath the Mountain", 150, w)).toBe("Beneath the…");
  });

  it("cuts inside a first word wider than the line", () => {
    expect(ellipsize("Unbroken", 50, w)).toBe("Unbr…");
  });
});

describe("balancedBlock", () => {
  it("is the plain block for a line that fits or that runs past the lines allowed", () => {
    expect(balancedBlock("a b", 100, 2, w)).toEqual(["a b"]);
    expect(balancedBlock("aaaa bbbb cccc dddd", 50, 2, w)).toEqual(block("aaaa bbbb cccc dddd", 50, 2, w));
  });

  it("does not leave one word alone on the last line", () => {
    const text = "ACHIEVEMENT · HERO ACHIEVEMENTS · THE HOBBIT";
    expect(block(text, 380, 2, w).at(-1)).toBe("HOBBIT");
    const lines = balancedBlock(text, 380, 2, w);
    expect(lines).toHaveLength(2);
    expect(lines.join(" ")).toBe(text);
    expect(lines.at(-1)?.split(" ").length).toBeGreaterThan(1);
  });
});
