import { describe, expect, it } from "vitest";

import { allTablesLabel, allTablesSpoken, decisionLine, goHint, pickNumber, pickSpoken, tabLabel } from "./words";
import { wordsNow } from "../../../ui/words";

describe("the front door's words", () => {
  it("names the table that waits, with the other player when one sits", () => {
    expect(decisionLine("Passage Through Mirkwood", "Sam", wordsNow())).toBe("Your decision at Passage Through Mirkwood, with Sam.");
    expect(decisionLine("Passage Through Mirkwood", null, wordsNow())).toBe("Your decision at Passage Through Mirkwood.");
    expect(goHint("Escape from Dol Guldur", wordsNow())).toBe("Opens the table for Escape from Dol Guldur");
  });

  it("counts the tables on All tables, and says the count aloud", () => {
    expect(allTablesLabel(2, wordsNow())).toBe("All tables · 2");
    expect(allTablesSpoken(1, wordsNow())).toBe("All tables, 1 table");
    expect(allTablesSpoken(3, wordsNow())).toBe("All tables, 3 tables");
    expect(wordsNow().onFrAllTablesTitle).toBe("All tables");
  });

  it("puts the count in the Scenarios tab's spoken name", () => {
    expect(tabLabel(0, wordsNow())).toBe("Scenarios");
    expect(tabLabel(1, wordsNow())).toBe("Scenarios, 1 table waits for your decision");
    expect(tabLabel(4, wordsNow())).toBe("Scenarios, 4 tables wait for your decision");
  });

  it("numbers a scenario in the picker", () => {
    expect(pickNumber(3, wordsNow())).toBe("Scenario 3");
    expect(pickSpoken("Journey Along the Anduin", 2, wordsNow())).toBe("Journey Along the Anduin, scenario 2");
  });
});
