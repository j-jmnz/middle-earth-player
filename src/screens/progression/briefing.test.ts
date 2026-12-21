// What a progression's briefing reads (briefing.ts), from run rows: the deal, the difficulties and the decks the gate refuses.
import { describe, expect, it } from "vitest";

import { PATH, progression, run } from "../../campaign/progression/test-kit";
import { laterCards, progressionBriefing } from "./briefing";

const open = (scenarioId: string, wins: ReturnType<typeof run>[] = []) => progressionBriefing({ progression: progression(), path: PATH, wins, fanMade: false, scenarioId, playable: () => true });

describe("the briefing of a quest played for a progression", () => {
  it("deals the open quest with the tag and the pool of the current step, and offers Easy and Normal", () => {
    const read = open("a1");
    expect(read.deal?.tag).toEqual({ id: "p1", step: "a" });
    expect([...(read.deal?.pool ?? [])]).toEqual(["P1"]);
    expect(read.difficulties).toEqual(["Easy", "Normal"]);
    expect(read.stepName).toBe("A");
    expect(read.poolStepName).toBe("A");
  });

  it("offers Nightmare only on a quest already won", () => {
    expect(open("a1", [run("a1")]).difficulties).toEqual(["Easy", "Normal", "Nightmare"]);
    expect(open("a2", [run("a1")]).difficulties).not.toContain("Nightmare");
  });

  it("deals nothing for a locked quest, a quest of another step not reached, or an unknown one", () => {
    expect(open("a2").deal).toBeNull();
    expect(open("b1").deal).toBeNull();
    expect(open("b1").difficulties).toEqual([]);
    expect(open("nowhere").deal).toBeNull();
  });

  it("names the step of the pool, which is the current one and not the quest's own", () => {
    const wins = [run("a1"), run("a2"), run("a3")];
    const read = open("a1", wins);
    expect(read.stepName).toBe("A");
    expect(read.poolStepName).toBe("B");
  });
});

describe("the decks the gate refuses in the briefing", () => {
  const packs = new Map<string, readonly string[]>([["early", ["P1"]], ["both", ["P1", "P3"]], ["late", ["P3"]]]);
  const packsOf = (code: string) => packs.get(code);
  const deck = (id: string, heroes: string[], cards: string[]) => ({ id, heroes, cards: cards.map((code) => ({ code })) });

  it("counts the cards of a deck that no pack of the pool prints", () => {
    const decks = [deck("ok", ["early"], ["both"]), deck("later", ["early", "late"], ["late", "both"]), deck("two", ["late"], ["late"])];
    const read = laterCards(decks, new Set(["P1"]), packsOf);
    expect([...read]).toEqual([["later", 1], ["two", 1]]);
  });

  it("holds a card with no pack outside the pool", () => {
    expect([...laterCards([deck("x", ["early"], ["unknown"])], new Set(["P1"]), packsOf)]).toEqual([["x", 1]]);
  });
});
