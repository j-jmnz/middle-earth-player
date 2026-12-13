// Rules: alep.multiple-stages (data/rules/entries.json). The lines of The Siege of Erebor are tested in lines-stages.test.ts, lines-objectives.test.ts, lines-places.test.ts and lines-treacheries.test.ts (a test titled with each line id, run
// again without the records of the line by `lineSpec`): a card-spec row builds its table from a layout, which has no stages, so a row cannot show a line that reads the stage of a card.
import { readdirSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

describe("the-siege-of-erebor card specs", () => {
  it("holds the line tests of the four card groups next to this file", () => {
    expect(readdirSync(import.meta.dirname).filter((name) => /^lines-.*\.test\.ts$/.test(name)).sort()).toEqual(["lines-objectives.test.ts", "lines-places.test.ts", "lines-stages.test.ts", "lines-treacheries.test.ts"]);
    expect(path.basename(import.meta.dirname)).toBe("the-siege-of-erebor");
  });
});
