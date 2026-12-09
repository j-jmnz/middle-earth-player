import { describe, expect, it } from "vitest";

import { isSentences } from "./dial-lines.ts";

describe("isSentences", () => {
  it("is true only when every line is a sentence, so names still run on and a sentence never meets a comma", () => {
    expect(isSentences(["He has 3 damage.", "Nine more destroys him."])).toBe(true);
    expect(isSentences(["Aldburg Provocateur (staging area)", "Pernicious Plotter"])).toBe(false);
    expect(isSentences(["Aldburg Provocateur", "Done."])).toBe(false);
    expect(isSentences([])).toBe(false);
  });
});
