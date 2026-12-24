// The one table of per-language words (words.ts), read in each menu language.
import { describe, expect, it } from "vitest";

import { LANGUAGE_CODES } from "./files";
import { doneLine, passedLine } from "./words";
import { removeAsk } from "../storage/words";
import { TABLES } from "../../../ui/words";

describe("the words of each picture language", () => {
  it.each(LANGUAGE_CODES)("%s has a thing to remove and two spoken lines in English", (code) => {
    const w = TABLES.en;
    expect(doneLine(code, w)).toMatch(/downloaded and ready offline/);
    expect(passedLine(code, 3, w)).toMatch(/3 pictures were not available/);
    expect(removeAsk({ kind: "group", name: code }, { bytes: 0, held: false }, false, w)).toMatch(/^Remove the (Italian|Spanish|German) pictures\?/);
  });
});
