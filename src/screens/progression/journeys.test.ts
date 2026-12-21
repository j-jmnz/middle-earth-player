// A progression as a hub journey (journeys.ts): where it stands, the merge with the campaign saves, and the kinds.
import { describe, expect, it } from "vitest";

import { progressOf } from "../../campaign/progression/judge";
import { PATH, progression, run } from "../../campaign/progression/test-kit";
import { TABLES } from "../../ui/words";
import { bothKinds, journeyLine, journeySpoken, mergeJourneys, standingOf } from "./journeys";

const w = TABLES.en;

describe("a progression's standing", () => {
  it("is the current step by its place among the steps walked, the current quest and the steps won", () => {
    const wins = ["a1", "a2", "a3"].map((id) => run(id));
    const standing = standingOf(progressOf(progression(), PATH, wins));
    expect(standing).toMatchObject({ stepNumber: 2, scenarioId: "b1", done: 1, total: 4 });
    expect(standing?.step.id).toBe("b");
  });

  it("counts a step before the start as neither done nor a step of the journey, and numbers the steps from the first", () => {
    const standing = standingOf(progressOf(progression({ start: "b" }), PATH, []));
    expect(standing).toMatchObject({ stepNumber: 2, done: 0, total: 3 });
  });

  it("does not count a step Coming later in the total, as the judge's summary says", () => {
    const progress = progressOf(progression(), PATH, [], false, (id) => id !== "o1");
    expect(standingOf(progress)).toMatchObject({ done: 0, total: 3 });
  });

  it("is null once every step is won", () => {
    const wins = ["a1", "a2", "a3", "b1", "o1", "c1"].map((id) => run(id));
    expect(standingOf(progressOf(progression(), PATH, wins))).toBeNull();
  });

  it("words the row with the seats once a game was dealt, and without before", () => {
    const standing = standingOf(progressOf(progression(), PATH, []));
    if (!standing) throw new Error("no standing");
    expect(journeyLine(standing, "Quest a1", 2, w)).toBe("Two-handed · Step 1 · Next: Quest a1");
    expect(journeyLine(standing, "Quest a1", null, w)).toBe("Step 1 · Next: Quest a1");
    expect(journeySpoken("Progression 2", standing, w)).toBe("Progression 2, step 1, 0 of 4 steps won");
  });
});

describe("the hub's journeys", () => {
  const at = (stamps: Record<string, number>) => (save: string) => stamps[save] ?? 0;

  it("keeps the saves' own order when there is no progression", () => {
    const merged = mergeJourneys(["s1", "s2", "s3"], at({ s1: 30, s2: 20, s3: 10 }), []);
    expect(merged.map((entry) => entry.kind === "campaign" && entry.save)).toEqual(["s1", "s2", "s3"]);
  });

  it("puts the journey played last on top, whichever kind", () => {
    const merged = mergeJourneys(["s1", "s2"], at({ s1: 30, s2: 10 }), [{ at: 20, id: "p1" }, { at: 40, id: "p2" }]);
    expect(merged.map((entry) => (entry.kind === "campaign" ? entry.save : entry.journey.id))).toEqual(["p2", "s1", "p1", "s2"]);
  });

  it("puts a progression never dealt after the saves, and a save before a progression it ties with", () => {
    const merged = mergeJourneys(["s1", "s2"], at({ s1: 0, s2: 0 }), [{ at: 0, id: "p1" }]);
    expect(merged.map((entry) => (entry.kind === "campaign" ? entry.save : entry.journey.id))).toEqual(["s1", "s2", "p1"]);
  });

  it("names each journey's kind only while both kinds are there", () => {
    expect(bothKinds([{ kind: "campaign" }, { kind: "campaign" }])).toBe(false);
    expect(bothKinds([{ kind: "progression" }])).toBe(false);
    expect(bothKinds([{ kind: "progression" }, { kind: "campaign" }])).toBe(true);
  });
});
