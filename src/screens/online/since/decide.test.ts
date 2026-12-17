// The decision of Since your last move (decide.ts) with the visit's rule (visit.ts): a player who closed the page while the other played sees the missed moves once, and not the moves watched live, a copy from before the number
// was kept, a first open, or a screen shown again with nothing new.
import { describe, expect, it } from "vitest";

import type { Entry } from "../../../campaign/online/protocol";
import { moveWordsOf } from "../decision/words";
import { decideSince, type SinceMarks } from "./decide";
import { FRESH_VISIT, REAL_GAP_MS, stepVisit, type Visit } from "./visit";

const entry = (n: number, seat: 0 | 1, type = "Pass"): Entry => ({ n, seat, id: `m${n}`, kind: "intent", intent: { type } as never });
const words = (intent: Parameters<typeof moveWordsOf>[0]) => moveWordsOf(intent, (id) => id);

/** The row's column: `null` is a copy from before the number was kept; a write only goes forward. */
function row(start: number | null): SinceMarks & { value: () => number | null } {
  let held = start;
  return { read: () => held, write: (n) => (held = held === null || n > held ? n : held), value: () => held };
}

/** One look at the table by a player in seat 1: the log as the device holds it, and what the sheet would say. */
const look = (marks: SinceMarks, entries: readonly Entry[]) => decideSince({ marks, entries, seat: 1, applied: entries.at(-1)?.n ?? 0, words, other: "Aragorn", kicker: "Round 1 · Planning" });

describe("decideSince", () => {
  it("lists what the other player did after the number shown, and moves the number to the end of the log", () => {
    const marks = row(2);
    const view = look(marks, [entry(1, 1), entry(2, 0), entry(3, 0, "DeclineTravel"), entry(4, 1), entry(5, 0)]);
    expect(view).toMatchObject({ other: "Aragorn", kicker: "Round 1 · Planning", earlier: 0 });
    expect(view?.lines.map((line) => line.text)).toEqual(["Did not travel", "Passed"]);
    expect(marks.value()).toBe(5);
  });

  it("does not list the same entries again for a screen shown again", () => {
    const marks = row(0);
    const log = [entry(1, 0), entry(2, 0)];
    expect(look(marks, log)).not.toBeNull();
    expect(look(marks, log)).toBeNull();
  });

  it("shows nothing for a copy from before the number was kept or the first open of a deal, and keeps the number from then on", () => {
    const marks = row(null);
    expect(look(marks, [entry(1, 0), entry(2, 0)])).toBeNull();
    expect(marks.value()).toBe(2);
    expect(look(marks, [entry(1, 0), entry(2, 0), entry(3, 0)])?.lines).toHaveLength(1);
  });

  it("shows nothing when only the player's own moves, or nothing, came after the number", () => {
    expect(look(row(1), [entry(1, 0), entry(2, 1), entry(3, 1)])).toBeNull();
    expect(look(row(3), [entry(1, 0), entry(2, 0), entry(3, 0)])).toBeNull();
  });

  it("shows nothing for a spectator", () => {
    const marks = row(0);
    expect(decideSince({ marks, entries: [entry(1, 0)], seat: null, applied: 1, words, other: "Aragorn", kicker: null })).toBeNull();
  });
});

describe("a player who comes back", () => {
  it("is told once, after a gap that is real, and not for the moves watched live", () => {
    const marks = row(null);
    let visit: Visit = FRESH_VISIT;
    const live = (now: number, log: readonly Entry[]) => {
      const step = stepVisit(visit, true, now);
      visit = step.visit;
      if (step.act === "decide") return look(marks, log);
      if (step.act === "mark") marks.write(log.at(-1)?.n ?? 0);
      return null;
    };
    // The first open of the game: no sheet, and the number is kept.
    expect(live(0, [entry(1, 0), entry(2, 1)])).toBeNull();
    // The other player's move comes live while the table is in view: the number follows, no sheet.
    expect(live(10, [entry(1, 0), entry(2, 1), entry(3, 0)])).toBeNull();
    expect(marks.value()).toBe(3);
    // The connection drops and comes back after a short while, with a move that arrived live: no sheet.
    visit = stepVisit(visit, false, 20).visit;
    expect(live(20 + REAL_GAP_MS - 1, [entry(1, 0), entry(2, 1), entry(3, 0), entry(4, 0)])).toBeNull();
    // The page is closed: the other player moves twice. The page opens again, a new visit.
    visit = FRESH_VISIT;
    const view = live(100_000, [entry(1, 0), entry(2, 1), entry(3, 0), entry(4, 0), entry(5, 0, "DeclineTravel"), entry(6, 0)]);
    expect(view?.lines.map((line) => line.n)).toEqual([5, 6]);
    // The same entries are not listed again, for a connection that came back after a real gap or a screen shown again.
    visit = stepVisit(visit, false, 110_000).visit;
    expect(live(110_000 + REAL_GAP_MS, [entry(1, 0), entry(2, 1), entry(3, 0), entry(4, 0), entry(5, 0, "DeclineTravel"), entry(6, 0)])).toBeNull();
  });
});
