// The sentence for each refusal of a move: it names the reason, and a reason it does not know stays visible.
import { describe, expect, it } from "vitest";

import { refusedWords } from "./refusal-words.ts";

describe("refusedWords", () => {
  it("says why a move was not taken", () => {
    expect(refusedWords("stale")).toMatch(/other player moved first/);
    expect(refusedWords("over")).toMatch(/over/);
  });

  it("has words for the refusals of the seat actions", () => {
    for (const reason of ["given", "not_absent", "not_stopped"]) expect(refusedWords(reason)).not.toMatch(/did not take that move/);
  });

  it("names a reason it does not know", () => {
    expect(refusedWords("weird_reason")).toContain("weird_reason");
  });
});
