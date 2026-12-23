import { describe, expect, it } from "vitest";

import { dateWords } from "../history/words";
import { allPlayersWords, compareNote, lossWords, causeLine, countsLine, escapeLine, pairWords, perGameWords, progressWords, sourceWords, streakWords, winWords, unwonLine, weeklyWords, heroLine, playedWords, questLine, rateWords, totalsLine } from "./words";
import { TABLES, wordsNow } from "../../ui/words";

describe("profile words", () => {
  it("words the rate", () => {
    expect(rateWords(null)).toBeNull();
    expect(rateWords(0.5937)).toBe("59%");
  });
  it("words the time played", () => {
    expect(playedWords(0, wordsNow())).toBe("0 min");
    expect(playedWords(42 * 60000, wordsNow())).toBe("42 min");
    expect(playedWords(80 * 60000, wordsNow())).toBe("1 h 20 min");
    expect(playedWords(46 * 3_600_000, wordsNow())).toBe("46 h");
  });
  it("words the History row", () => {
    expect(totalsLine({ games: 64, wins: 38, rate: 38 / 64, activeMs: 46 * 3_600_000 }, wordsNow())).toBe("64 games · 59% won · 46 h played");
    expect(totalsLine({ games: 1, wins: 0, rate: 0, activeMs: 0 }, wordsNow())).toBe("1 game · 0% won");
  });
  it("words a quest and a hero", () => {
    expect(questLine(12, 5.2, wordsNow())).toBe("12 games · 5 rounds on average");
    expect(questLine(1, null, wordsNow())).toBe("1 game");
    expect(heroLine("Spirit", 27, wordsNow())).toBe("Spirit · 27 games");
    expect(heroLine(null, 1, wordsNow())).toBe("1 game");
    expect(heroLine("Spirit", 27, TABLES.fr)).toBe("Énergie · 27 parties");
  });

  it("words the endings", () => {
    expect(lossWords(1, wordsNow())).toBe("1 loss");
    expect(lossWords(3, wordsNow())).toBe("3 losses");
    expect(causeLine([{ cause: "A", games: 3 }, { cause: "B", games: 1 }], undefined, wordsNow())).toBe("3 × A, 1 × B");
    expect(causeLine([1, 2, 3, 4, 5].map((games) => ({ cause: `c${games}`, games })), undefined, wordsNow())).toBe("1 × c1, 2 × c2, 3 × c3 and 2 more");
    expect(escapeLine(5, Date.UTC(2026, 9, 24, 12), wordsNow())).toBe("5 rounds · 24 Oct 2026");
    expect(escapeLine(5, Date.UTC(2026, 9, 24, 12), wordsNow())).toBe(`5 rounds · ${dateWords(Date.UTC(2026, 9, 24, 12))}`);
    expect(escapeLine(null, null, wordsNow())).toBeNull();
  });
  it("says where the play facts come from only when they are partial", () => {
    expect(sourceWords(41, 64, wordsNow())).toBe("From 41 of 64 games");
    expect(sourceWords(64, 64, wordsNow())).toBeNull();
    expect(countsLine([{ name: "Combat", count: 31 }, { name: "Quest", count: 3 }])).toBe("Combat 31, Quest 3");
    expect(perGameWords(1.5)).toBe("1.5");
    expect(perGameWords(2)).toBe("2");
  });
  it("words the pace, the progress and the pairs", () => {
    expect(streakWords({ result: "won", games: 3 }, wordsNow())).toBe("3 wins");
    expect(streakWords({ result: "lost", games: 1 }, wordsNow())).toBe("1 loss");
    expect(winWords(1, wordsNow())).toBe("1 win");
    expect(weeklyWords(3.24)).toBe("3.2");
    expect(weeklyWords(12.4)).toBe("12");
    expect(progressWords(5, 9, wordsNow())).toBe("5 of 9");
    expect(unwonLine([], undefined, wordsNow())).toBe("Every quest won");
    expect(unwonLine(["A", "B", "C", "D", "E"], undefined, wordsNow())).toBe("Not won yet: A, B, C and 2 more");
    expect(pairWords("Aragorn", "Gimli", wordsNow())).toBe("Aragorn and Gimli");
  });
  it("words everyone's figures beside the player's", () => {
    expect(allPlayersWords(0.714, wordsNow())).toBe("All players 71%");
    expect(wordsNow().pfTooFew).toBe("Too few shared games");
    expect(compareNote(Date.UTC(2026, 11, 14, 3), 1204, wordsNow())).toBe("The mark on each bar shows all players: 1,204 shared games, as of 14 Dec 2026.");
    expect(compareNote(Date.UTC(2026, 11, 14), 1, wordsNow())).toContain("1 shared game, as of");
  });
});
