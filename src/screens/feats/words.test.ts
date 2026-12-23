// The words of the Feats screens (words.ts): the family subtitles, the counts, what a screen reader hears for a tile, a badge cell and the sheet (the name, the tier in words, earned or not earned), the progress
// lines, the sheet's rows, and that every feat has a tier word, a unit when it counts and a "How to earn it" line.
import { describe, expect, it } from "vitest";

import { TABLES } from "../../ui/words/index.ts";

import { FEAT_BY_ID, FEATS, TIERS } from "../../campaign/feats/catalogue";
import { runOf } from "../../../test/harness/feats/runs";
import {
  badgeLabel,
  badgeLine,
  cellLine,
  cellSpoken,
  foundWords,
  rarityOf,
  countWords,
  emptyPageLine,
  meterText,
  shortDay,
  tileLabel,
  NOT_EARNED,
  nameTone,
  rowLabel,
  VIEW_OPTIONS,
  viewWords,
  showWords,
  tierSection,
  tierWord,
  featName,
  featText,
  gameWords,
  aheadRows,
  cellLabel,
  dayWords,
  earnedRows,
  groupAnnouncement,
  movedLine,
  progressWords,
  sheetEyebrow,
  sheetTitleLabel,
  TIER_SECTIONS,
  TIER_WORDS,
  unitOf,
  howToEarn,
} from "./words";

const en = TABLES.en;
const italian = TABLES.it;

const feat = (id: string) => {
  const found = FEAT_BY_ID.get(id);
  if (!found) throw new Error(id);
  return found;
};

describe("what a screen reader hears", () => {
  it("says the name, the tier in words and the state for a Feats earned row", () => {
    expect(cellLabel(feat("the-three-hunters"))).toBe("The Three Hunters, silver feat, earned");
  });

  it("says the name, tier, state and date for a badge cell, Latest and a search result, and no date for one not earned", () => {
    const at = Date.UTC(2026, 11, 2, 12);
    expect(badgeLabel(feat("the-three-hunters"), at)).toBe("The Three Hunters, silver feat, earned 2 December 2026");
    expect(badgeLabel(feat("captain-of-the-west"), null)).toBe("Captain of the West, gold feat, not earned");
    expect(badgeLine(at)).toBe("2 Dec 2026");
    expect(shortDay(at)).toBe("2 Dec 2026");
    expect(badgeLine(null)).toBe("Not earned");
    expect(dayWords(at)).toBe("2 December 2026");
  });

  it("says the family, its subtitle and its count for a tile, as one sentence", () => {
    expect(tileLabel("silver", 7, 18)).toBe("Silver, Many paths, 7 of 18 earned");
    expect(tileLabel("mithril", 0, 1)).toBe("Mithril, Beyond all price, 0 of 1 earned");
    expect(countWords(7, 18)).toBe("7 of 18");
    expect(meterText(1, 1)).toBe("1 of 1 earned");
  });

  it("says why a family's page is empty for the Show choice", () => {
    expect(emptyPageLine("earned")).toBe("No feat of this family is earned yet.");
    expect(emptyPageLine("ahead")).toBe("Every feat of this family is earned.");
  });

  it("announces the group once, with the names", () => {
    expect(groupAnnouncement(["The Three Hunters", "Together We Strike"])).toBe("Feats earned: The Three Hunters, Together We Strike");
  });

  it("names every tier and every section, and gives every feat a name, a tier word and a How to earn it line", () => {
    for (const tier of TIERS) {
      expect(TIER_WORDS[tier]).toBeTruthy();
      expect(TIER_SECTIONS[tier]).toBeTruthy();
    }
    // The subtitles the user chose (user instruction, 2026-12-10).
    expect(TIER_SECTIONS).toEqual({ stone: "The road begins", silver: "Many paths", gold: "Songs of renown", nightmare: "Shadows deepen", slayer: "Bane of the Enemy", kindred: "Fellowship of kin", progression: "One step at a time", multiplayer: "Two at one table", mithril: "Beyond all price" });
    for (const one of FEATS) {
      expect(cellLabel(one)).toContain(one.name);
      expect(cellLabel(one)).toContain(`${TIER_WORDS[one.tier].toLowerCase()} feat`);
      expect(howToEarn(one).length, one.id).toBeGreaterThan(10);
    }
  });
});

describe("progress", () => {
  it("is told in the feat's own words, with the count and its goal", () => {
    expect(progressWords(feat("a-hundred-victories"), { have: 14, need: 100 })).toBe("14 of 100 wins");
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
    expect(earnedRows(feat("the-three-hunters"), Date.UTC(2026, 11, 2, 12), run, "Journey Along the Anduin", names)).toEqual([
      { id: "earned", label: "Earned", value: "2 December 2026" },
      { id: "scenario", label: "Scenario", value: "Journey Along the Anduin" },
      { id: "decks", label: "Decks", value: "Aragorn, Legolas, Gimli / Boromir" },
      { id: "game", label: "Game", value: "Two-handed · Normal · 9 rounds" },
    ]);
    expect(earnedRows(feat("the-three-hunters"), Date.UTC(2026, 11, 2, 12), null, null, names)).toEqual([{ id: "earned", label: "Earned", value: "2 December 2026" }]);
  });

  it("gives a feat ahead the four lines, with None yet until a game counts, and no limit and no unlock", () => {
    const rows = aheadRows(feat("a-hundred-victories"), { have: 0, need: 100 });
    expect(rows.map((row) => row.label)).toEqual(["How to earn it", "From your games", "Time limit", "Does it unlock anything"]);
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
    expect(Object.values(showWords())).toEqual(["All", "Earned", "Not earned"]);
    expect(showWords().ahead).toBe(NOT_EARNED);
  });
});

describe("the list view", () => {
  it("names the two views", () => {
    expect(VIEW_OPTIONS).toEqual(["grid", "list"]);
    expect(Object.values(viewWords())).toEqual(["Grid", "List"]);
  });

  it("reads a row as the badge's sentence and the whole condition", () => {
    const one = feat("captain-of-the-west");
    expect(rowLabel(one, null, undefined)).toBe(`${badgeLabel(one, null)}. ${one.description}`);
    expect(rowLabel(one, Date.UTC(2026, 11, 2, 12), undefined)).toContain("earned 2 December 2026. ");
    // A counted feat not earned says its progress last; an earned one and a feat of one do not.
    const counted = feat("a-hundred-victories");
    expect(rowLabel(counted, null, { have: 14, need: 100 })).toBe(`${badgeLabel(counted, null)}. ${counted.description}. 14 of 100 wins`);
    expect(rowLabel(counted, null, { have: 0, need: 100 })).toContain(". 0 of 100 wins");
    expect(rowLabel(counted, 1_000, { have: 100, need: 100 })).not.toContain("of 100");
    expect(rowLabel(counted, null, { have: 0, need: 1 })).toBe(`${badgeLabel(counted, null)}. ${counted.description}`);
  });

  it("tones the name of a feat the same on a cell and a row", () => {
    expect([nameTone(true), nameTone(false)]).toEqual(["text-bone", "text-muted"]);
  });

  it("puts the date in the accent under an earned cell, and the progress or Not earned, muted, under one not earned", () => {
    const at = Date.UTC(2026, 11, 2, 12);
    expect(cellLine(at, { have: 3, need: 5 })).toEqual({ text: "2 Dec 2026", tone: "text-accent" });
    expect(cellLine(null, { have: 12, need: 25 })).toEqual({ text: "12 / 25", tone: "text-muted" });
    expect(cellLine(null, { have: 0, need: 100 })).toEqual({ text: "0 / 100", tone: "text-muted" });
    expect(cellLine(null, { have: 0, need: 1 })).toEqual({ text: NOT_EARNED, tone: "text-muted" });
    expect(cellLine(null, undefined)).toEqual({ text: NOT_EARNED, tone: "text-muted" });
  });

  it("says a cell's progress to a screen reader as the cell shows it, and only for a counted feat not earned", () => {
    const counted = feat("a-hundred-victories");
    expect(cellSpoken(counted, null, { have: 14, need: 100 })).toBe(`${badgeLabel(counted, null)}. 14 of 100 wins`);
    expect(cellSpoken(counted, 1_000, { have: 100, need: 100 })).toBe(badgeLabel(counted, 1_000));
    expect(cellSpoken(counted, null, { have: 0, need: 1 })).toBe(badgeLabel(counted, null));
    expect(cellSpoken(counted, null, undefined)).toBe(badgeLabel(counted, null));
  });

  it("heads the search results with the number found", () => {
    expect([foundWords(12), foundWords(1)]).toEqual(["12 feats found", "1 feat found"]);
  });

  it("words how rare a feat is as a share of the shared games, and says nothing when no game earned it", () => {
    expect(rarityOf(24, 1200)).toEqual({ line: "Earned in 2% of shared games", rare: true });
    expect(rarityOf(11, 1200)).toEqual({ line: "Earned in fewer than 1% of shared games", rare: true });
    expect(rarityOf(12, 1200)).toEqual({ line: "Earned in 1% of shared games", rare: true });
    expect(rarityOf(60, 1200)).toEqual({ line: "Earned in 5% of shared games", rare: false });
    expect(rarityOf(59, 1200)?.rare).toBe(true);
    expect(rarityOf(900, 1200)).toEqual({ line: "Earned in 75% of shared games", rare: false });
    expect(rarityOf(0, 1200)).toBeNull();
    expect(rarityOf(5, 0)).toBeNull();
  });
});

describe("the words in Italian", () => {
  it("holds a name and a description in Italian for every feat, and none for a feat that is gone", () => {
    for (const words of [en, italian]) {
      expect(Object.keys(words.ftName).sort()).toEqual(FEATS.map((one) => one.id).sort());
      expect(Object.keys(words.ftText).sort()).toEqual(FEATS.map((one) => one.id).sort());
    }
    for (const one of FEATS) {
      expect(en.ftName[one.id], one.id).toBe(one.name);
      expect(en.ftText[one.id], one.id).toBe(one.description);
    }
    for (const one of FEATS) {
      expect(featName(one, italian), one.id).not.toBe("");
      expect(featText(one, italian), one.id).not.toBe(one.description);
      expect(featName(one, en)).toBe(one.name);
      expect(featText(one, en)).toBe(one.description);
    }
  });

  it("keeps the English words the card and the bot print", () => {
    for (const tier of TIERS) {
      expect(tierWord(tier, en)).toBe(TIER_WORDS[tier]);
      expect(tierSection(tier, en)).toBe(TIER_SECTIONS[tier]);
      expect(tierWord(tier, italian)).toBeTruthy();
    }
  });

  it("tells the count, the unit and the date in Italian, with the singular for one", () => {
    expect(progressWords(feat("a-hundred-victories"), { have: 14, need: 100 }, italian)).toBe("14 su 100 vittorie");
    expect(movedLine(feat("a-hundred-victories"), { have: 1, need: 100 }, italian)).toBe("Cento vittorie: 1 vittoria");
    expect(unitOf(feat("orc-slayer"), 25, italian)).toBe("nemici Orc distrutti");
    expect(countWords(7, 18, italian)).toBe("7 su 18");
    expect(dayWords(Date.UTC(2026, 11, 2, 12), italian)).toBe("2 dicembre 2026");
    expect(foundWords(1, italian)).toBe("1 impresa trovata");
    expect(howToEarn(feat("through-shadow"), italian)).toBe("Ogni scenario diverso con cui vinci in Incubo, una volta.");
  });

  it("builds the game line from the table", () => {
    const run = runOf({ id: "r1", scenarioId: "journey-along-the-anduin", seatCount: 1, rounds: 3, heroes: [["a"]], setup: { difficulty: "Nightmare", modeCard: null, seats: [] } });
    expect(gameWords(run, en)).toBe("True solo · Nightmare · 3 rounds");
    expect(gameWords(run, italian)).toBe(`${italian.seatSolo} · Incubo · 3 round`);
  });

  it("says on the sheet of any feat but a Progression one that its game was dealt from a progression", () => {
    const run = runOf({ id: "r1", seatCount: 1, rounds: 9, heroes: [["a"]], setup: { difficulty: "Normal", modeCard: null, seats: [], progression: { id: "p1", step: "core-set" } } });
    const line = (id: string, w = en) => earnedRows(feat(id), 0, run, null, (code) => code, w).find((row) => row.id === "game")?.value;
    expect(line("swift-arrows")).toBe("True solo · Normal · Progression · 9 rounds");
    expect(line("swift-arrows", italian)).toContain(italian.progKindProgression);
    expect(line("first-milestone")).toBe("True solo · Normal · 9 rounds");
  });
});
