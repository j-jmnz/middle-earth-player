// The words of the Feats screens (words.ts): what a screen reader hears for a cell, a row, Latest and a section (the name, the tier in words, earned or not earned), the progress lines, the sheet's rows, and
// that every feat has a tier word, a unit when it counts and a "What counts" line.
import { describe, expect, it } from "vitest";

import { FEAT_BY_ID, FEATS, TIERS } from "../../campaign/feats/catalogue";
import { runOf } from "../../../test/harness/feats/runs";
import {
  aheadLine,
  NOT_EARNED,
  SHOW_WORDS,
  aheadRows,
  cellLabel,
  dayWords,
  earnedRows,
  groupAnnouncement,
  latestLabel,
  latestLine,
  moreLabel,
  movedLine,
  progressWords,
  rowLabel,
  sectionLabel,
  sheetEyebrow,
  sheetTitleLabel,
  TIER_SECTIONS,
  TIER_WORDS,
  unitOf,
  whatCounts,
} from "./words";

const feat = (id: string) => {
  const found = FEAT_BY_ID.get(id);
  if (!found) throw new Error(id);
  return found;
};

describe("what a screen reader hears", () => {
  it("says the name, the tier in words and the state for a shelf cell, which is earned", () => {
    expect(cellLabel(feat("the-three-hunters"))).toBe("The Three Hunters, silver feat, earned");
  });

  it("says the name, tier, state, the condition and the progress as a sentence for a row", () => {
    expect(rowLabel(feat("captain-of-the-west"), { have: 14, need: 124 })).toBe("Captain of the West, gold feat, not earned. Win every scenario of the set. 14 of 124 scenarios won");
    // A feat that does not count says no progress.
    expect(rowLabel(feat("onward"), { have: 0, need: 1 })).toBe("Onward, stone feat, not earned. Quest successfully by 20 or more.");
  });

  it("says the name, tier and date, with the scenario, for Latest", () => {
    const at = Date.UTC(2026, 11, 2, 12);
    expect(latestLabel(feat("the-three-hunters"), at, "Journey Along the Anduin")).toBe("Latest feat: The Three Hunters, silver, earned 2 December 2026 in Journey Along the Anduin");
    expect(latestLine(at, "Journey Along the Anduin")).toBe("Journey Along the Anduin · 2 December 2026");
    expect(latestLine(at, null)).toBe("2 December 2026");
    expect(dayWords(at)).toBe("2 December 2026");
  });

  it("says the tier, the screen name and how many are earned for a section head, and the tier for Show more", () => {
    expect(sectionLabel("silver", 3)).toBe("Silver, ways to play, 3 earned");
    expect(moreLabel(11, "silver")).toBe("Show 11 more Silver feats");
  });

  it("announces the group once, with the names", () => {
    expect(groupAnnouncement(["The Three Hunters", "Together We Strike"])).toBe("Feats earned: The Three Hunters, Together We Strike");
  });

  it("names every tier and every section, and gives every feat a name, a tier word and a What counts line", () => {
    for (const tier of TIERS) {
      expect(TIER_WORDS[tier]).toBeTruthy();
      expect(TIER_SECTIONS[tier]).toBeTruthy();
    }
    for (const one of FEATS) {
      expect(cellLabel(one)).toContain(one.name);
      expect(cellLabel(one)).toContain(`${TIER_WORDS[one.tier].toLowerCase()} feat`);
      expect(whatCounts(one).length, one.id).toBeGreaterThan(10);
    }
  });
});

describe("progress", () => {
  it("is told in the feat's own words, with the count and its goal", () => {
    expect(progressWords(feat("a-hundred-victories"), { have: 14, need: 100 })).toBe("14 of 100 wins");
    expect(aheadLine(feat("a-hundred-victories"), { have: 14, need: 100 })).toBe("Not earned · 14 of 100 wins");
    expect(aheadLine(feat("onward"), { have: 0, need: 1 })).toBe("Not earned");
    expect(unitOf(feat("orc-slayer"))).toBe("Orc enemies destroyed");
    expect(unitOf(feat("through-shadow"))).toBe("Nightmare scenarios won");
    expect(unitOf(feat("the-free-peoples"))).toBe("heroes");
    expect(unitOf(feat("foe-hammer"))).toBe("feats earned");
  });

  it("is one line for a counted feat the game moved", () => {
    expect(movedLine(feat("a-hundred-victories"), { have: 14, need: 100 })).toBe("A Hundred Victories: 14 wins");
    expect(movedLine(feat("a-hundred-victories"), { have: 1, need: 100 })).toBe("A Hundred Victories: 1 win");
    expect(movedLine(feat("true-silver"), { have: 1, need: 69 })).toBe("True-silver: 1 feat earned");
  });
});

describe("the sheet's rows", () => {
  const run = runOf({ id: "r1", scenarioId: "journey-along-the-anduin", seatCount: 2, rounds: 9, heroes: [["a", "b", "c"], ["d"]], setup: { difficulty: "Normal", modeCard: null, seats: [] } });

  it("gives an earned feat its date, scenario, decks and game, and none of what the run does not know", () => {
    const names = (code: string) => ({ a: "Aragorn", b: "Legolas", c: "Gimli", d: "Boromir" })[code] ?? code;
    expect(earnedRows(Date.UTC(2026, 11, 2, 12), run, "Journey Along the Anduin", names)).toEqual([
      { label: "Earned", value: "2 December 2026" },
      { label: "Scenario", value: "Journey Along the Anduin" },
      { label: "Decks", value: "Aragorn, Legolas, Gimli / Boromir" },
      { label: "Game", value: "Two-handed · Normal · 9 rounds" },
    ]);
    expect(earnedRows(Date.UTC(2026, 11, 2, 12), null, null, names)).toEqual([{ label: "Earned", value: "2 December 2026" }]);
  });

  it("gives a feat ahead the four lines, with None yet until a game counts, and no limit and no unlock", () => {
    const rows = aheadRows(feat("a-hundred-victories"), { have: 0, need: 100 });
    expect(rows.map((row) => row.label)).toEqual(["What counts", "From your games", "Time limit", "Does it unlock anything"]);
    expect(rows[1]?.value).toBe("None yet");
    expect(rows[2]?.value).toBe("None. It never expires.");
    expect(rows[3]?.value).toBe("No. It is a record only.");
    expect(aheadRows(feat("a-hundred-victories"), { have: 14, need: 100 })[1]?.value).toBe("14 of 100 wins");
  });

  it("says the tier and the state in the eyebrow", () => {
    expect(sheetEyebrow(feat("the-three-hunters"), true)).toBe("Silver · Earned");
    expect(sheetEyebrow(feat("captain-of-the-west"), false)).toBe("Gold · Not earned");
  });

  it("names the feat, its tier and its state in the title a screen reader reads", () => {
    expect(sheetTitleLabel(feat("the-three-hunters"), true)).toBe("The Three Hunters. Silver feat, earned");
    expect(sheetTitleLabel(feat("captain-of-the-west"), false)).toBe("Captain of the West. Gold feat, not earned");
  });

  it("names the three Show choices with the words the rows use", () => {
    expect(Object.values(SHOW_WORDS)).toEqual(["All", "Earned", "Not earned"]);
    expect(SHOW_WORDS.ahead).toBe(NOT_EARNED);
  });
});
