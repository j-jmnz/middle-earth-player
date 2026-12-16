import { describe, expect, it } from "vitest";

import { ALL_TABLES_TITLE, allTablesLabel, allTablesSpoken, decisionLine, goHint, pickNumber, pickSpoken, tabLabel } from "./words";

describe("the front door's words", () => {
  it("names the table that waits, with the other player when one sits", () => {
    expect(decisionLine("Passage Through Mirkwood", "Sam")).toBe("Your decision at Passage Through Mirkwood, with Sam.");
    expect(decisionLine("Passage Through Mirkwood", null)).toBe("Your decision at Passage Through Mirkwood.");
    expect(goHint("Escape from Dol Guldur")).toBe("Opens the table for Escape from Dol Guldur");
  });

  it("counts the tables on All tables, and says the count aloud", () => {
    expect(allTablesLabel(2)).toBe("All tables · 2");
    expect(allTablesSpoken(1)).toBe("All tables, 1 table");
    expect(allTablesSpoken(3)).toBe("All tables, 3 tables");
    expect(ALL_TABLES_TITLE).toBe("All tables");
  });

  it("puts the count in the Scenarios tab's spoken name", () => {
    expect(tabLabel(0)).toBe("Scenarios");
    expect(tabLabel(1)).toBe("Scenarios, 1 table waits for your decision");
    expect(tabLabel(4)).toBe("Scenarios, 4 tables wait for your decision");
  });

  it("numbers a scenario in the picker", () => {
    expect(pickNumber(3)).toBe("Scenario 3");
    expect(pickSpoken("Journey Along the Anduin", 2)).toBe("Journey Along the Anduin, scenario 2");
  });
});
