// The one table of per-language words (words.ts, `LANGUAGE_WORDS`), read in each menu language.
import { describe, expect, it } from "vitest";

import { LANGUAGE_CODES } from "./files";
import { LANGUAGE_WORDS, doneLine, passedLine } from "./words";
import { removeAsk } from "../storage/words";
import { TABLES } from "../../../ui/words";

describe("the words of each picture language", () => {
  it.each(LANGUAGE_CODES)("%s has a name, a thing to remove and two spoken lines in English", (code) => {
    const w = TABLES.en;
    expect(LANGUAGE_WORDS[code].name(w)).not.toBe("");
    expect(doneLine(code, w)).toMatch(/downloaded and ready offline/);
    expect(passedLine(code, 3, w)).toMatch(/3 pictures were not available/);
    expect(removeAsk({ kind: "group", name: code }, { bytes: 0, held: false }, false, w)).toMatch(/^Remove the (Italian|Spanish|German) pictures\?/);
  });

  it("says where a language's pictures come from, and how many are here", () => {
    const w = TABLES.en;
    expect(w.languageCoversItalian({ held: 2, total: 3 })).toBe("2 of 3 pictures · From the Italian community's server");
    expect(w.languageCoversSite({ held: 0, total: 1 })).toBe("0 of 1 picture · From ringsplayer.app");
  });
});
