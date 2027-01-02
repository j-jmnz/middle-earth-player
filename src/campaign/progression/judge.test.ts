// The judge reads run rows only (docs/brief.md, Progression): each moment below is a list of runs, never a game.
import { describe, expect, it } from "vitest";

import { progressionPath } from "./paths.ts";
import { alsoWonIn, dealOf, difficultiesOf, judgedRun, progressOf, runCounts, summaryOf } from "./judge.ts";
import { CYCLES, PATH, progression, run } from "./test-kit.ts";

const quest = (progress: ReturnType<typeof progressOf>, id: string) => progress.steps.flatMap((step) => step.quests).find((one) => one.scenarioId === id);
const state = (progress: ReturnType<typeof progressOf>, id: string) => progress.steps.find((step) => step.step.id === id)?.state;

describe("the judge of a progression", () => {
  it("starts on the first quest of the first step, with every later quest locked", () => {
    const progress = progressOf(progression(), PATH, []);
    expect(progress.current).toBe("a");
    expect(progress.currentQuest).toBe("a1");
    expect(state(progress, "a")).toBe("open");
    expect(state(progress, "b")).toBe("locked");
    expect(quest(progress, "a1")).toEqual({ scenarioId: "a1", won: false, locked: false, coming: false, win: null });
    expect(quest(progress, "a2")?.locked).toBe(true);
    expect(quest(progress, "b1")?.locked).toBe(true);
  });

  it("locks the second quest of a box until the first is won, and does the step on the third win", () => {
    const one = progressOf(progression(), PATH, [run("a1")]);
    expect(quest(one, "a1")?.won).toBe(true);
    expect(quest(one, "a2")?.locked).toBe(false);
    expect(quest(one, "a3")?.locked).toBe(true);
    expect(state(one, "a")).toBe("open");
    const two = progressOf(progression(), PATH, [run("a1"), run("a2")]);
    expect(two.currentQuest).toBe("a3");
    expect(state(two, "a")).toBe("open");
    const three = progressOf(progression(), PATH, [run("a1"), run("a2"), run("a3")]);
    expect(state(three, "a")).toBe("won");
    expect(three.current).toBe("b");
    expect(state(three, "b")).toBe("open");
  });

  it("does not count a tagged run of a locked quest", () => {
    const progress = progressOf(progression(), PATH, [run("a2"), run("a3")]);
    expect(quest(progress, "a2")).toEqual({ scenarioId: "a2", won: false, locked: true, coming: false, win: null });
    expect(quest(progress, "a3")?.won).toBe(false);
    expect(progress.currentQuest).toBe("a1");
  });

  it("counts a win at Easy or Normal, with one seat or two, and never a loss", () => {
    expect(quest(progressOf(progression(), PATH, [run("a1", { difficulty: "Easy" })]), "a1")?.won).toBe(true);
    expect(quest(progressOf(progression(), PATH, [run("a1", { seats: 2 })]), "a1")?.won).toBe(true);
    expect(quest(progressOf(progression(), PATH, [run("a1", { result: "lost" })]), "a1")?.won).toBe(false);
  });

  it("does not count a Nightmare win of a quest not won before, and offers Nightmare only on a quest already won", () => {
    const nightmare = progressOf(progression(), PATH, [run("a1", { difficulty: "Nightmare" })]);
    expect(quest(nightmare, "a1")?.won).toBe(false);
    expect(difficultiesOf(nightmare, "a1")).toEqual(["Easy", "Normal"]);
    const won = progressOf(progression(), PATH, [run("a1")]);
    expect(difficultiesOf(won, "a1")).toEqual(["Easy", "Normal", "Nightmare"]);
    expect(difficultiesOf(won, "a3")).toEqual([]);
    expect(difficultiesOf(won, "nothing")).toEqual([]);
  });

  it("does not count a run with a deck of a later pack, but counts a card printed in an early and a late pack", () => {
    expect(quest(progressOf(progression(), PATH, [run("a1", { packs: [["P2"]] })]), "a1")?.won).toBe(false);
    expect(quest(progressOf(progression(), PATH, [run("a1", { packs: [["P1"], ["P2", "P1"]] })]), "a1")?.won).toBe(true);
    expect(quest(progressOf(progression(), PATH, [run("a1", { packs: [["P1"], ["P2"]] })]), "a1")?.won).toBe(false);
  });

  it("does not count a run whose packs are null, a run with no tag and a run of another progression", () => {
    expect(quest(progressOf(progression(), PATH, [run("a1", { packs: null })]), "a1")?.won).toBe(false);
    expect(quest(progressOf(progression(), PATH, [run("a1", { tag: null })]), "a1")?.won).toBe(false);
    expect(quest(progressOf(progression(), PATH, [run("a1", { tag: { id: "other", step: "a" } })]), "a1")?.won).toBe(false);
    expect(quest(progressOf(progression(), PATH, [run("a1", { tag: { id: "p1", step: "nowhere" } })]), "a1")?.won).toBe(false);
  });

  it("holds a win to the pool of the step it was dealt from, and a tag cannot name a step the player had not reached", () => {
    // The deck of a late step's pack, under a tag that names the early step: the pool of that step does not hold it.
    expect(quest(progressOf(progression(), PATH, [run("a1", { packs: [["P3"]] })]), "a1")?.won).toBe(false);
    // The same deck under a tag naming step C, whose pool holds P3: the quest is in step A, so the tag is ahead of the player.
    expect(quest(progressOf(progression(), PATH, [run("a1", { packs: [["P3"]], tag: { id: "p1", step: "c" } })]), "a1")?.won).toBe(false);
  });

  it("does not read a campaign win or a win from the Scenarios tab as the progression's", () => {
    const progress = progressOf(progression(), PATH, [run("a1", { tag: null, kind: "campaign", campaignId: "camp" }), run("a1", { tag: null })]);
    expect(quest(progress, "a1")?.won).toBe(false);
  });

  it("lets an optional step be skipped, without holding the next one", () => {
    const wonTo = [run("a1"), run("a2"), run("a3"), run("b1")];
    const held = progressOf(progression(), PATH, wonTo);
    expect(held.current).toBe("o");
    expect(held.currentQuest).toBe("o1");
    const skipped = progressOf(progression({ skipped: ["o"] }), PATH, wonTo);
    expect(state(skipped, "o")).toBe("skipped");
    expect(skipped.current).toBe("c");
    expect(quest(skipped, "c1")?.locked).toBe(false);
  });

  it("lets a skipped step be played later: its win counts and the step reads won", () => {
    const wonTo = [run("a1"), run("a2"), run("a3"), run("b1")];
    const back = progressOf(progression({ skipped: ["o"] }), PATH, [...wonTo, run("o1", { tag: { id: "p1", step: "c" }, packs: [["P1"]] })]);
    expect(quest(back, "o1")).toEqual({ scenarioId: "o1", won: true, locked: false, coming: false, win: { difficulty: "Normal", seats: 1 } });
    expect(state(back, "o")).toBe("won");
    expect(back.current).toBe("c");
  });

  describe("a step the player has passed", () => {
    const wonTo = [run("a1"), run("a2"), run("a3"), run("b1")];
    const atC = run("c1", { tag: { id: "p1", step: "c" }, packs: [["P3"]] });

    it("holds the next step while no run was dealt from a later one", () => {
      const held = progressOf(progression(), PATH, wonTo);
      expect(held.current).toBe("o");
      expect(quest(held, "c1")?.locked).toBe(true);
    });

    it("does not pull the player back when a skipped step is returned to after a win at a later step", () => {
      const back = progressOf(progression(), PATH, [...wonTo, atC]);
      expect(back.current).toBeNull();
      expect(back.poolStep).toBe("c");
      expect(state(back, "o")).toBe("open");
      expect(quest(back, "o1")).toEqual({ scenarioId: "o1", won: false, locked: false, coming: false, win: null });
      expect(quest(back, "c1")?.won).toBe(true);
      // Played from the pool of the current step, the passed quest is won and the step reads won.
      const played = progressOf(progression(), PATH, [...wonTo, atC, run("o1", { tag: { id: "p1", step: "c" }, packs: [["P3"]] })]);
      expect(state(played, "o")).toBe("won");
      expect(played.poolStep).toBe("c");
    });

    it("keeps a win at a later step when a scenario becomes playable in an update", () => {
      const dealt = (id: string) => id !== "o1";
      const before = progressOf(progression(), PATH, [...wonTo, atC], false, dealt);
      expect(state(before, "o")).toBe("coming");
      expect(quest(before, "c1")?.won).toBe(true);
      const after = progressOf(progression(), PATH, [...wonTo, atC], false, () => true);
      expect(quest(after, "c1")?.won).toBe(true);
      expect(after.poolStep).toBe("c");
      expect(difficultiesOf(after, "o1")).toEqual(["Easy", "Normal"]);
      expect(dealOf(progression(), PATH, after, "o1")?.tag).toEqual({ id: "p1", step: "c" });
    });

    it("takes a run of an earlier quest dealt from a later step for no sign that the player went on", () => {
      const forged = progressOf(progression(), PATH, [run("b1", { tag: { id: "p1", step: "c" }, packs: [["P3"]] })]);
      expect(forged.current).toBe("a");
      expect(quest(forged, "b1")?.won).toBe(false);
    });
  });

  it("locks a skipped step behind the quests before it that are in play", () => {
    const early = progressOf(progression({ skipped: ["o"] }), PATH, [run("a1")]);
    expect(quest(early, "o1")?.locked).toBe(true);
  });

  it("does not skip a step that is not optional", () => {
    expect(state(progressOf(progression({ skipped: ["b"] }), PATH, []), "b")).toBe("locked");
  });

  it("leaves out the Saga Expansions and their packs when the progression has none, and walks them when it has", () => {
    const without = progressOf(progression(), PATH, []);
    expect(without.steps.map((one) => one.step.id)).toEqual(["a", "b", "o", "c"]);
    const withSagas = progressOf(progression({ sagas: true }), PATH, []);
    expect(withSagas.steps.map((one) => one.step.id)).toEqual(["a", "b", "o", "s", "c"]);
    // A saga win does not count in a progression without the sagas: there is no such quest.
    expect(quest(without, "s1")).toBeUndefined();
  });

  it("walks a fan-made step only while fan-made content is on", () => {
    expect(progressOf(progression(), PATH, []).steps.some((one) => one.step.id === "f")).toBe(false);
    const on = progressOf(progression(), PATH, [], true);
    expect(on.steps.at(-1)?.step.id).toBe("f");
  });

  it("starts at a later step: the earlier steps read as skipped, and no win before the start counts", () => {
    const late = progression({ start: "b" });
    const progress = progressOf(late, PATH, [run("a1"), run("a2"), run("a3")]);
    expect(state(progress, "a")).toBe("skipped");
    expect(quest(progress, "a1")).toEqual({ scenarioId: "a1", won: false, locked: true, coming: false, win: null });
    expect(progress.current).toBe("b");
    expect(quest(progress, "b1")?.locked).toBe(false);
    expect(summaryOf(progress)).toMatchObject({ done: 0, total: 3 });
  });

  it("is done when every step is won: no current step, and the next deal is held to the last step's pool", () => {
    const every = [run("a1"), run("a2"), run("a3"), run("b1"), run("o1", { tag: { id: "p1", step: "o" } }), run("c1", { packs: [["P3"]], tag: { id: "p1", step: "c" } })];
    const done = progressOf(progression(), PATH, every);
    expect(done.current).toBeNull();
    expect(done.currentQuest).toBeNull();
    expect(done.poolStep).toBe("c");
    expect(summaryOf(done)).toEqual({ step: null, scenarioId: null, done: 4, total: 4 });
  });

  it("holds The Hunt for Gollum until The Dark of Mirkwood is won or skipped", () => {
    const path = progressionPath("original-mirkwood");
    const mine = (skipped: string[] = []) => progression({ path: path.id, start: "core-set", skipped });
    const won = (scenarioId: string, step: string) => run(scenarioId, { tag: { id: "p1", step }, packs: [["Core"]] });
    const core = ["passage-through-mirkwood", "journey-along-the-anduin", "escape-from-dol-guldur"].map((id) => won(id, "core-set"));
    const held = progressOf(mine(), path, core);
    expect(held.current).toBe("the-dark-of-mirkwood");
    expect(state(held, "the-hunt-for-gollum")).toBe("locked");
    expect(progressOf(mine(["the-dark-of-mirkwood"]), path, core).current).toBe("the-hunt-for-gollum");
    const done = progressOf(mine(), path, [...core, won("the-oath", "the-dark-of-mirkwood"), won("the-caves-of-nibin-dum", "the-dark-of-mirkwood")]);
    expect(done.current).toBe("the-hunt-for-gollum");
    expect(state(done, "the-dark-of-mirkwood")).toBe("won");
  });

  it("summarises the journey: the current step and quest, and the steps done against all", () => {
    const progress = progressOf(progression(), PATH, [run("a1"), run("a2"), run("a3"), run("b1")]);
    const summary = summaryOf(progress);
    expect(summary.step?.id).toBe("o");
    expect(summary.scenarioId).toBe("o1");
    expect(summary).toMatchObject({ done: 2, total: 4 });
  });

  it("deals the open quest from the pool of the current step, a quest already won again, and nothing for a locked quest", () => {
    const progress = progressOf(progression(), PATH, [run("a1"), run("a2"), run("a3")]);
    const open = dealOf(progression(), PATH, progress, "b1");
    expect(open?.tag).toEqual({ id: "p1", step: "b" });
    expect([...(open?.pool ?? [])].sort()).toEqual(["P1", "P2"]);
    expect(dealOf(progression(), PATH, progress, "a1")?.tag.step).toBe("b");
    expect(dealOf(progression(), PATH, progress, "c1")).toBeNull();
    expect(dealOf(progression(), PATH, progress, "unknown")).toBeNull();
  });

  it("holds the deal and the win to the same pool when the cards open by cycle: a card of a later pack of the cycle counts, one of the next cycle does not", () => {
    const byCycle = progression({ path: "cycles", cards: "cycle" });
    const first = run("a1");
    const deal = dealOf(byCycle, CYCLES, progressOf(byCycle, CYCLES, [first]), "b1");
    expect([...(deal?.pool ?? [])]).toEqual(["P1", "P2", "P3"]);
    const won = (packs: string[][], as = byCycle) => quest(progressOf(as, CYCLES, [first, run("b1", { packs })]), "b1")?.won;
    expect(won([["P3"]])).toBe(true);
    expect(won([["P4"]])).toBe(false);
    expect(won([["P3"]], progression({ path: "cycles" }))).toBe(false);
    expect(runCounts(run("b1", { packs: [["P3"]] }), byCycle, CYCLES)).toBe(true);
    expect(runCounts(run("b1", { packs: [["P3"]] }), progression({ path: "cycles" }), CYCLES)).toBe(false);
  });

  it("names the other places a quest was won, never the progression's own win", () => {
    const runs = [run("a1"), run("a1", { tag: null }), run("a1", { tag: null, kind: "campaign", campaignId: "camp" }), run("a1", { tag: null, kind: "campaign", campaignId: "camp" }), run("a1", { tag: null, result: "lost", kind: "campaign", campaignId: "other" })];
    expect(alsoWonIn(runs, "a1", "p1")).toEqual([{ kind: "standalone" }, { kind: "campaign", campaignId: "camp" }]);
    expect(alsoWonIn(runs, "a2", "p1")).toEqual([]);
  });

  it("reads a stored row: the setup column is parsed, and one that does not read leaves the run with no tag", () => {
    const stored = judgedRun({ scenarioId: "a1", result: "won", kind: "standalone", campaignId: null, setup: { difficulty: "Normal", modeCard: null, seats: [{ deckId: null, prebuilt: false, packs: [["P1"]] }], progression: { id: "p1", step: "a" } } });
    expect(quest(progressOf(progression(), PATH, [stored]), "a1")?.won).toBe(true);
    const broken = judgedRun({ scenarioId: "a1", result: "won", kind: "standalone", campaignId: null, setup: { difficulty: "Normal" } });
    expect(broken.setup).toBeNull();
    expect(quest(progressOf(progression(), PATH, [broken]), "a1")?.won).toBe(false);
  });

  it("reads an older run as before: no progression field", () => {
    const old = judgedRun({ scenarioId: "a1", result: "won", kind: "standalone", campaignId: null, setup: { difficulty: "Normal", modeCard: null, seats: [{ deckId: null, prebuilt: false, packs: null }] } });
    expect(old.setup?.progression).toBeUndefined();
  });

  describe("a scenario the app does not deal yet", () => {
    const dealt = (id: string) => id !== "o1" && id !== "b1";

    it("shows as Coming later and holds no later quest", () => {
      const progress = progressOf(progression(), PATH, [run("a1"), run("a2"), run("a3")], false, dealt);
      expect(quest(progress, "b1")).toEqual({ scenarioId: "b1", won: false, locked: false, coming: true, win: null });
      expect(state(progress, "b")).toBe("coming");
      expect(state(progress, "o")).toBe("coming");
      expect(progress.current).toBe("c");
      expect(progress.currentQuest).toBe("c1");
      expect(quest(progress, "c1")?.locked).toBe(false);
    });

    it("offers no difficulty and no deal, and is counted in no summary", () => {
      const progress = progressOf(progression(), PATH, [run("a1"), run("a2"), run("a3")], false, dealt);
      expect(difficultiesOf(progress, "b1")).toEqual([]);
      expect(dealOf(progression(), PATH, progress, "b1")).toBeNull();
      expect(summaryOf(progress)).toMatchObject({ done: 1, total: 2 });
    });

    it("leaves a path with every quest dealt as it was", () => {
      expect(progressOf(progression(), PATH, [run("a1")], false, () => true)).toEqual(progressOf(progression(), PATH, [run("a1")]));
    });
  });
});
