import { describe, expect, it } from "vitest";

import { dockReadout, type Readout } from "../../play/readouts/readout";
import { columnPlan } from "./column-plan";

// A Quest-phase column at UI scale 1 with no row reaching over it: only the dock's height changes the head's room.
const base = { insets: { top: 0, right: 0, bottom: 0, left: 0 }, s: 1, columnHeight: 400, numbersRow: 28, feet: null, peekRoom: 0, questNumbers: true, scaleLive: true };
const quest: Readout = { kind: "quest", stats: [{ icon: "willpower", value: 10, word: "Willpower" }], result: "6 progress if nothing changes" };

// The room the head gets above a dock of `dock` points (headRoom: the column less the foot padding, the dock and the 4 pt gap).
function dockFor(room: number): number {
  const { footPad } = columnPlan({ ...base, dockHeight: 100, dockHasNumbers: false });
  return base.columnHeight - footPad - 4 - room;
}

describe("columnPlan", () => {
  // Issue #407: the dock had grown (the Actions list) and dropped its numbers for the meter. Its room held the compact meter, but with the numbers
  // row back it would not: the dock took the numbers back while the head still drew the meter, over the dock's words.
  it("hides the meter whenever the dock keeps its numbers", () => {
    const plan = columnPlan({ ...base, dockHeight: dockFor(50), dockHasNumbers: false });
    expect(plan.room).toBe(50);
    expect(plan.meterShown).toBe(false);
    expect(dockReadout(quest, plan.meterShown)?.stats).toHaveLength(1);
    expect(plan.headMode).toBe("hidden");
  });

  it("draws the meter in the mode its room holds when the dock leaves the numbers out", () => {
    const compact = columnPlan({ ...base, dockHeight: dockFor(80), dockHasNumbers: false });
    expect(compact.meterShown).toBe(true);
    expect(dockReadout(quest, compact.meterShown)?.stats).toHaveLength(0);
    expect(compact.headMode).toBe("compact");
    const full = columnPlan({ ...base, dockHeight: dockFor(150), dockHasNumbers: false });
    expect(full.headMode).toBe("full");
  });

  it("draws no meter outside the Quest phase", () => {
    expect(columnPlan({ ...base, dockHeight: dockFor(150), dockHasNumbers: true, scaleLive: false }).headMode).toBe("hidden");
  });
});
