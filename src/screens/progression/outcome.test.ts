// The outcome of a game dealt for a progression (outcome.ts), from run rows: whether the win counts, the next quest, the step it finished and the lines of a loss.
import { describe, expect, it } from "vitest";

import { PATH, progression, run } from "../../campaign/progression/test-kit";
import { namedCards, progressionOutcome, type OutcomeInput } from "./outcome";

const newCards = (packs: readonly string[]) => ({ names: packs.map((pack) => `Card of ${pack}`), more: 2 });

function outcome(extra: Partial<OutcomeInput>) {
  return progressionOutcome({ progression: progression(), path: PATH, scenarioId: "a1", result: "won", difficulty: "Normal", wins: [], pending: run("a1"), fanMade: false, campaignOpen: false, newCards, playable: () => true, ...extra });
}

describe("the outcome of a game for a progression", () => {
  it("counts a win inside a step and plays the next quest of it", () => {
    const read = outcome({});
    expect(read.counted).toEqual({ stepName: "A" });
    expect(read.next).toEqual({ scenarioId: "a2" });
    expect(read.stepDone).toBeNull();
  });

  it("names the next step and its new cards when the win finishes the step", () => {
    const read = outcome({ scenarioId: "a3", wins: [run("a1"), run("a2")], pending: run("a3") });
    expect(read.stepDone).toEqual({ stepName: "A", following: { name: "B", cards: { names: ["Card of P2"], more: 2 }, pick: "test/b/no-sagas" } });
    expect(read.next).toEqual({ scenarioId: "b1" });
  });

  it("counts the next step's new cards against the packs the player already has", () => {
    let held: ReadonlySet<string> = new Set();
    outcome({ scenarioId: "a3", wins: [run("a1"), run("a2")], pending: run("a3"), newCards: (packs, had) => ((held = had), newCards(packs)) });
    expect([...held]).toEqual(["P1"]);
  });

  it("does not say a step is finished for a quest played again", () => {
    const wins = [run("a1"), run("a2"), run("a3")];
    const read = outcome({ scenarioId: "a3", wins, pending: run("a3") });
    expect(read.counted).not.toBeNull();
    expect(read.stepDone).toBeNull();
    expect(read.next).toEqual({ scenarioId: "b1" });
  });

  it("reads a game already written (its run is among the wins) as a win, with no step finished", () => {
    const read = outcome({ wins: [run("a1")], pending: null });
    expect(read.counted).toEqual({ stepName: "A" });
    expect(read.stepDone).toBeNull();
  });

  it("does not count a Nightmare win, a loss, or a win the judge does not hold", () => {
    expect(outcome({ difficulty: "Nightmare", pending: run("a1", { difficulty: "Nightmare" }) }).counted).toBeNull();
    expect(outcome({ result: "lost", pending: null }).counted).toBeNull();
    expect(outcome({ pending: run("a1", { packs: [["P9"]] }) }).counted).toBeNull();
  });

  it("says a campaign does not change only for a win that counts", () => {
    expect(outcome({ campaignOpen: true }).campaign).toBe(true);
    expect(outcome({ campaignOpen: true, result: "lost", pending: null }).campaign).toBe(false);
  });

  it("says a win on Easy also counts after a loss on Normal only", () => {
    expect(outcome({ result: "lost", pending: null }).easyCounts).toBe(true);
    expect(outcome({ result: "lost", pending: null, difficulty: "Easy" }).easyCounts).toBe(false);
    expect(outcome({}).easyCounts).toBe(false);
  });

  it("has no next quest once every step is won", () => {
    const wins = [run("a1"), run("a2"), run("a3"), run("b1"), run("o1"), run("c1")];
    const read = outcome({ scenarioId: "c1", wins, pending: run("c1") });
    expect(read.next).toBeNull();
  });
});

describe("the named cards", () => {
  it("lists heroes first, three at most, and counts the rest", () => {
    const cards = [{ name: "Ally", typeCode: "ally" }, { name: "Boromir", typeCode: "hero" }, { name: "Event", typeCode: "event" }, { name: "Gimli", typeCode: "hero" }, { name: "Lore", typeCode: "ally" }];
    expect(namedCards(cards)).toEqual({ names: ["Boromir", "Gimli", "Ally"], more: 2 });
  });
});
