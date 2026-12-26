// What a progression's briefing reads (briefing.ts), from run rows: the deal, the difficulties and the decks the gate refuses.
import { describe, expect, it } from "vitest";

import { PATH, progression, run } from "../../campaign/progression/test-kit";
import { poolProblems } from "../../campaign/progression/pool";
import { laterCards, progressionBriefing } from "./briefing";

const open = (scenarioId: string, wins: ReturnType<typeof run>[] = []) => progressionBriefing({ progression: progression(), path: PATH, wins, fanMade: false, scenarioId, playable: () => true });

describe("the briefing of a quest played for a progression", () => {
  it("deals the open quest with the tag and the pool of the current step, and offers Easy and Normal", () => {
    const read = open("a1");
    expect(read.deal?.tag).toEqual({ id: "p1", step: "a" });
    expect([...(read.deal?.pool ?? [])]).toEqual(["P1"]);
    expect(read.difficulties).toEqual(["Easy", "Normal"]);
    expect(read.stepName).toBe("A");
    expect(read.through).toEqual({ step: "A", cycle: null });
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

  it("names the quest to play for a locked quest, and none for a quest that is open or not in the progression", () => {
    expect(open("a2").opensAfter).toBe("a1");
    expect(open("b1").opensAfter).toBe("a1");
    expect(open("a1").opensAfter).toBeNull();
    expect(open("nowhere").opensAfter).toBeNull();
  });

  it("names the step of the pool, which is the current one and not the quest's own", () => {
    const wins = [run("a1"), run("a2"), run("a3")];
    const read = open("a1", wins);
    expect(read.stepName).toBe("A");
    expect(read.through).toEqual({ step: "B", cycle: null });
  });
});

describe("the decks the gate refuses in the briefing", () => {
  const packs = new Map<string, readonly string[]>([["early", ["P1"]], ["both", ["P1", "P3"]], ["late", ["P3"]]]);
  const packsOf = (code: string) => packs.get(code);
  type Held = { id: string; heroes: string[]; cards: string[]; loot?: string[] };
  const deck = (id: string, heroes: string[], cards: string[], loot?: string[]): Held => ({ id, heroes, cards, ...(loot ? { loot } : {}) });
  const seatOf = (held: Held) => ({ heroes: held.heroes, deck: held.cards, ...(held.loot ? { loot: held.loot } : {}) });

  it("counts the cards of a deck that no pack of the pool prints", () => {
    const decks = [deck("ok", ["early"], ["both"]), deck("later", ["early", "late"], ["late", "both"]), deck("two", ["late"], ["late"])];
    expect([...laterCards(decks, seatOf, new Set(["P1"]), packsOf)]).toEqual([["later", 1], ["two", 1]]);
  });

  it("holds a card with no pack outside the pool", () => {
    expect([...laterCards([deck("x", ["early"], ["unknown"])], seatOf, new Set(["P1"]), packsOf)]).toEqual([["x", 1]]);
  });

  it("holds the loot a deck brings, as the deal's gate does: a deck whose only later card is loot is refused", () => {
    const decks = [deck("loot", ["early"], ["both"], ["late"]), deck("plain", ["early"], ["both"])];
    expect([...laterCards(decks, seatOf, new Set(["P1"]), packsOf)]).toEqual([["loot", 1]]);
    // The same seat through the gate: one problem, naming the loot card.
    expect(poolProblems([seatOf(decks[0] as Held)], new Set(["P1"]), packsOf, (code) => code)).toHaveLength(1);
  });
});
