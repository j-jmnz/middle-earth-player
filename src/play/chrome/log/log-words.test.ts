import { describe, expect, it } from "vitest";

import { TABLES } from "../../../ui/words/index.ts";
import type { RoundFigures } from "../../store/log/round-figures.ts";
import { logWidth } from "./log-width.ts";
import { phaseHeading, questWords, roundWords, threatWords } from "./log-words.ts";

// The Log's figures in words (docs/design-system-table.md, Reading panels).
const w = TABLES.en;
const figures = (over: Partial<RoundFigures>): RoundFigures => ({ round: 3, quests: [], threats: [], lost: [], score: null, ...over });

describe("the Log's words", () => {
  it("name the round and the phase", () => {
    expect([roundWords(0, w), roundWords(3, w)]).toEqual(["Setup", "Round 3"]);
    expect([phaseHeading("Beginning of round", w), phaseHeading("Combat", w), phaseHeading("End of round", w)]).toEqual(["Beginning of round", "Combat", "End of round"]);
  });

  it("say each quest of the round in numbers", () => {
    const [failed, won] = [{ willpower: 0, threat: 3 }, { willpower: 14, threat: 5 }];
    expect([questWords(figures({ quests: [won] }), w), questWords(figures({ quests: [failed, won] }), w), questWords(figures({}), w)]).toEqual(["14 against 5", "0 against 3, 14 against 5", null]);
  });

  it("say each player's threat, by name to a screen reader, and with no name in a solo game", () => {
    expect(threatWords(figures({ threats: [{ seat: 0, now: 45 }, { seat: 1, now: 30 }] }), undefined, w)).toEqual({ text: "45, 30", said: "Player 1 45, Player 2 30" });
    expect(threatWords(figures({ threats: [{ seat: 0, now: 28 }] }), undefined, w)).toEqual({ text: "28", said: "28" });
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
