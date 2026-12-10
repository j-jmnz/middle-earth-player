// The Feats screen's search (search.ts): every word of the query in the name and description of a feat or the printed name and text of an achievement, case, accents and punctuation ignored, and the words
// the screen says for a result. No game is played.
import { describe, expect, it } from "vitest";

import { FEAT_BY_ID } from "../../campaign/feats/catalogue";
import { printedSheets } from "./printed-words";
import { featMatches, isSearching, lineCount, matchesQuery, noAchievementMatch, noFeatMatch, resultAnnouncement, rowMatches, searchSheets } from "./search";

const feat = (id: string) => {
  const found = FEAT_BY_ID.get(id);
  if (!found) throw new Error(id);
  return found;
};

describe("matchesQuery", () => {
  it("matches every word, in any order, ignoring case, accents and punctuation", () => {
    expect(matchesQuery("TRAITOR numenor", "The Númenórean traitor, in Gondor")).toBe(true);
    expect(matchesQuery("gondor traitor", "The traitor, in Gondor")).toBe(true);
    expect(matchesQuery("elf's", "An elf’s road")).toBe(true);
  });

  it("fails when one word is missing, and matches anything for an empty query", () => {
    expect(matchesQuery("traitor mordor", "The traitor, in Gondor")).toBe(false);
    expect(matchesQuery("", "anything")).toBe(true);
    expect(matchesQuery("   ", "anything")).toBe(true);
    expect(matchesQuery(" ! ", "anything")).toBe(true);
    expect(isSearching("  ")).toBe(false);
    expect(isSearching(" orc ")).toBe(true);
  });

  it("reads across the texts it is given", () => {
    expect(matchesQuery("name text", "the name", "the text")).toBe(true);
  });
});

describe("a feat", () => {
  it("matches by its name or its description", () => {
    const hunters = feat("the-three-hunters");
    expect(featMatches(hunters, "three hunters")).toBe(true);
    expect(featMatches(hunters, "THREE")).toBe(true);
    const word = hunters.description.split(" ").find((part) => /^[a-z]{5,}$/.test(part)) ?? "";
    expect(featMatches(hunters, word)).toBe(true);
    expect(featMatches(hunters, "three zzzz")).toBe(false);
  });
});

describe("the achievements", () => {
  const sheets = printedSheets(new Set(), new Set());
  const row = sheets[0]?.rows[0];

  it("keeps a sheet whole for an empty query, and only the lines that match otherwise, each part apart", () => {
    expect(searchSheets(sheets, "")).toHaveLength(sheets.length);
    expect(lineCount(searchSheets(sheets, " "))).toBe(lineCount(sheets));
    expect(row).toBeDefined();
    if (!row) return;
    const found = searchSheets(sheets, row.name);
    expect(found.length).toBeGreaterThan(0);
    expect(found.every((sheet) => [...sheet.rows, ...sheet.campaignRows].every((one) => rowMatches(one, row.name)))).toBe(true);
    expect(found[0]?.rows.some((one) => one.id === row.id)).toBe(true);
    expect(lineCount(found)).toBeLessThan(lineCount(sheets));
  });

  it("drops a sheet with no line left and finds nothing for a word no line holds", () => {
    expect(searchSheets(sheets, "qqqqzzzz")).toEqual([]);
    const campaign = sheets.find((sheet) => sheet.campaignRows.length > 0);
    const only = campaign?.campaignRows[0];
    if (!campaign || !only) throw new Error("no campaign-only line");
    const found = searchSheets(sheets, only.name).find((sheet) => sheet.list.id === campaign.list.id);
    expect(found?.campaignRows.some((one) => one.id === only.id)).toBe(true);
  });
});

describe("the words", () => {
  it("names the query in the empty line, and says the count politely", () => {
    expect(noFeatMatch(" orc ")).toBe("No feat matches “orc”.");
    expect(noAchievementMatch("orc")).toBe("No achievement matches “orc”.");
    expect(resultAnnouncement("feat", 3)).toBe("3 feats match");
    expect(resultAnnouncement("feat", 1)).toBe("1 feat matches");
    expect(resultAnnouncement("achievement", 0)).toBe("No achievement matches");
  });
});
