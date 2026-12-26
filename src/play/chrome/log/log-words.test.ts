import { describe, expect, it } from "vitest";

import { TABLES } from "../../../ui/words/index.ts";
import type { RoundFigures } from "../../store/round-figures.ts";
import { logWidth } from "./log-width.ts";
import { bestWords, pageWords, phaseHeading, questFailed, questWords, shortPageWords, threatWords } from "./log-words.ts";

// The Log's figures in words (docs/design-system-table.md, Reading panels).
const w = TABLES.en;
const figures = (over: Partial<RoundFigures>): RoundFigures => ({ round: 3, quests: [], progress: 0, threats: [], lost: [], score: null, ...over });

describe("the Log's words", () => {
  it("name the round and the phase", () => {
    expect([pageWords(0, 4, w), pageWords(3, 4, w), pageWords(4, 4, w)]).toEqual(["Setup", "Round 3 of 4", "Round 4"]);
    expect([shortPageWords(0, 14, w), shortPageWords(12, 14, w), shortPageWords(14, 14, w)]).toEqual(["Setup", "Round 12 / 14", "Round 14"]);
    expect([phaseHeading("Beginning of round", w), phaseHeading("Combat", w), phaseHeading("End of round", w)]).toEqual(["Beginning of round", "Combat", "End of round"]);
  });

  it("say how the quest went", () => {
    const won = figures({ quests: [{ willpower: 14, threat: 5 }], progress: 9 });
    const failed = figures({ quests: [{ willpower: 9, threat: 11 }] });
    const many = figures({ quests: [{ willpower: 0, threat: 3 }, { willpower: 14, threat: 5 }], progress: 9 });
    expect([questWords(won, w), questWords(failed, w), questWords(many, w), questWords(figures({}), w)]).toEqual(["14 against 5, 9 progress", "9 against 11, failed by 2", "2 quests, 9 progress", null]);
    expect([won, failed, many, figures({})].map(questFailed)).toEqual([false, true, false, false]);
  });

  it("say each player's threat, with no name in a solo game", () => {
    const two = figures({ threats: [{ seat: 0, change: 1, now: 45 }, { seat: 1, change: -3, now: 30 }] });
    expect(threatWords(two, undefined, w)).toEqual({ text: "P1 45 (+1), P2 30 (−3)", said: "Player 1 45 (+1), Player 2 30 (−3)" });
    expect(threatWords(figures({ threats: [{ seat: 0, change: 0, now: 28 }] }), undefined, w).text).toBe("28");
  });

  it("say the best win with its rounds, when they were kept", () => {
    expect([bestWords({ score: 168, rounds: 5 }, w), bestWords({ score: 168, rounds: 1 }, w), bestWords({ score: 168, rounds: null }, w)]).toEqual(["168, in 5 rounds", "168, in 1 round", "168"]);
  });
});

describe("the Log's width", () => {
  it("is the reading frame's until the window has the room and the height for the list of rounds", () => {
    expect(logWidth(300, 828, false, 1)).toEqual({ width: 300, wide: false });
    expect(logWidth(300, 984, true, 1)).toEqual({ width: 300, wide: false });
    expect(logWidth(300, 960, false, 1)).toEqual({ width: 960, wide: true });
    expect(logWidth(300, 1900, false, 1)).toEqual({ width: 980, wide: true });
    expect(logWidth(375, 984, false, 1.25)).toEqual({ width: 375, wide: false });
  });
});
