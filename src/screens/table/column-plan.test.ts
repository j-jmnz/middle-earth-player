import { describe, expect, it } from "vitest";

import { DOCK_PAD_DENSE_PX, detailLines, plannedBlock, planWords, rowsRoom, TITLE_PX, TRAY_LABEL_LINE_PX, TRAY_ROW_PAD_PX, trayRoom, wordsWindow } from "../../play/choice/dock/budget";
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

// Issue #739: Aragorn's Response on a short phone. The meter took the numbers row, the dock gave the freed room to the Response's printed line and grew, the meter had no room
// and went, the row came back and the line folded again, on every frame. The dock is laid out here as table-dock.tsx does it: each frame is planned from what the last one measured.
describe("the meter over a dock with the choice's rows open", () => {
  const NUMBERS = 24;
  // The height label type draws a line at (tailwind.config.js, `label`); the budget counts LABEL_PX.
  const LABEL_LINE = 17;
  // One Response whose printed line takes three lines, a one-line readout, and `foot` points of buttons. `drawn` is the lines the title takes on
  // the screen: the budget counts wide letters, so "Aragorn · Response" is budgeted two lines and drawn on one.
  function frames(columnHeight: number, foot: number, title: string, drawn: number, text: number): string[] {
    let seen = { dock: 0, block: 0, numbers: true };
    const states: string[] = [];
    for (let frame = 0; frame < 60; frame += 1) {
      const { meterShown } = columnPlan({ ...base, columnHeight: columnHeight + 8, numbersRow: NUMBERS, dockHeight: seen.dock, dockHasNumbers: seen.numbers });
      const row = trayRoom(true, text);
      const space = wordsWindow({ room: columnHeight, block: seen.block + row, dense: true });
      const { titleLines } = planWords({ space, dense: true, clamp: true, title, textWidth: 198, hasLine: false, foldable: true, text });
      const detail = Math.min(3, detailLines(rowsRoom({ column: columnHeight, block: seen.block, titleLines, dense: true, text }), text));
      const block = foot + LABEL_LINE * text + (meterShown ? 0 : NUMBERS);
      const rows = Math.max(row, (TRAY_LABEL_LINE_PX + detail * LABEL_LINE) * text + TRAY_ROW_PAD_PX);
      seen = { dock: Math.min(columnHeight, Math.min(titleLines, drawn) * TITLE_PX * text + DOCK_PAD_DENSE_PX + rows + block), block: plannedBlock(block, meterShown ? NUMBERS : 0), numbers: !meterShown };
      states.push(`${meterShown ? "meter" : "numbers"} ${titleLines} ${detail}`);
    }
    return states;
  }

  it("settles on one layout at every height of the column, whatever the title and the text size", () => {
    for (const [title, drawn] of [["Aragorn · Response", 1], ["Player 1 · Aragorn · Response", 2]] as const) {
      for (const text of [1, 1.3]) {
        for (let foot = 60; foot <= 140; foot += 10) {
          for (let column = 200; column <= 400; column += 1) {
            const last = new Set(frames(column, foot, title, drawn, text).slice(-20));
            expect([...last], `${title}, text ${text}, buttons ${foot}, column ${column}`).toHaveLength(1);
          }
        }
      }
    }
  });
});
