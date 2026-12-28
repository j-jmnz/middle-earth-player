import { describe, expect, it } from "vitest";

import { DOCK_PAD_DENSE_PX, detailLines, planWords, rowsRoom, TITLE_PX, TRAY_LABEL_LINE_PX, TRAY_ROW_PAD_PX, trayRoom, wordsWindow } from "../../play/choice/dock/budget";
import { steadied } from "../../play/choice/dock/steady";
import { dockWithNumbers } from "../../play/readouts/command-head";
import { dockReadout, type Readout } from "../../play/readouts/readout";
import { columnPlan } from "./column-plan";

// A Quest-phase column at UI scale 1 with no row reaching over it: only the dock's height changes the head's room.
const base = { insets: { top: 0, right: 0, bottom: 0, left: 0 }, s: 1, columnHeight: 400, numbersRow: 28, feet: null, peekRoom: 0, questNumbers: true, scaleLive: true };
const quest: Readout = { kind: "quest", stats: [{ icon: "willpower", value: 10, word: "Willpower" }], result: "6 progress if nothing changes" };

// The room the head gets above a dock of `dock` points (headRoom: the column less the foot padding, the dock and the 4 pt gap).
function dockFor(room: number): number {
  const { footPad } = columnPlan({ ...base, dockHeight: 100, planDock: 100 + 28 });
  return base.columnHeight - footPad - 4 - room;
}

describe("columnPlan", () => {
  // Issue #407: the dock had grown (the Actions list) and dropped its numbers for the meter. Its room held the compact meter, but with the numbers
  // row back it would not: the dock took the numbers back while the head still drew the meter, over the dock's words.
  it("hides the meter whenever the dock keeps its numbers", () => {
    const plan = columnPlan({ ...base, dockHeight: dockFor(50), planDock: dockFor(50) + 28 });
    expect(plan.room).toBe(50);
    expect(plan.meterShown).toBe(false);
    expect(dockReadout(quest, plan.meterShown)?.stats).toHaveLength(1);
    expect(plan.headMode).toBe("hidden");
  });

  it("draws the meter in the mode its room holds when the dock leaves the numbers out", () => {
    const compact = columnPlan({ ...base, dockHeight: dockFor(80), planDock: dockFor(80) + 28 });
    expect(compact.meterShown).toBe(true);
    expect(dockReadout(quest, compact.meterShown)?.stats).toHaveLength(0);
    expect(compact.headMode).toBe("compact");
    const full = columnPlan({ ...base, dockHeight: dockFor(150), planDock: dockFor(150) + 28 });
    expect(full.headMode).toBe("full");
  });

  it("draws no meter outside the Quest phase", () => {
    expect(columnPlan({ ...base, dockHeight: dockFor(150), planDock: dockFor(150), scaleLive: false }).headMode).toBe("hidden");
  });
});

// Issue #739: Aragorn's Response on a short phone. The meter took the numbers row, the dock gave the freed room to the Response's printed line and grew, the meter had no room
// and went, the row came back and the line folded again, on every frame. Heights rounded one by one did the same to the meter alone at other UI and text sizes, and to the rows'
// reach. The dock is laid out here as table-dock.tsx and view.tsx do it: each frame is planned from what the last one measured, on the pixels of a phone.
describe("the meter over a dock with the choice's rows open", () => {
  // The height label type draws a line at (tailwind.config.js, `label`); the budget counts LABEL_PX.
  const LABEL_LINE = 17;
  type Phone = { s: number; text: number; density: number };
  // One Response whose printed line takes three lines, a one-line readout, and `foot` points of buttons. `drawn` is the lines the title takes on
  // the screen: the budget counts wide letters, so "Aragorn · Response" is budgeted two lines and drawn on one.
  type Moment = { column: number; foot: number; title: string; drawn: number; staging: number | null };

  /** The layouts the last frames went through: one when the column has settled. */
  function lastLayouts({ s, text, density }: Phone, { column, foot, title, drawn, staging }: Moment): string[] {
    const pixels = (height: number) => Math.round(height * density) / density;
    const numbers = pixels(24 * s * text);
    const row = trayRoom(true, text);
    const feet = staging == null ? null : { staging, engaged: 1000 };
    let seen = { dock: 0, plan: 0, block: 0, numbersRow: 28 * s };
    const layouts: string[] = [];
    for (let frame = 0; frame < 24; frame += 1) {
      const { meterShown, numbersTaken, footPad, reach } = columnPlan({ ...base, s, columnHeight: column, dockHeight: seen.dock, planDock: seen.plan, numbersRow: seen.numbersRow, feet });
      const room = column - footPad;
      const space = wordsWindow({ room, block: seen.block + row * s, dense: true }, s);
      const { titleLines } = planWords({ space, dense: true, clamp: true, title, textWidth: 198 * s, hasLine: false, foldable: true, text }, s);
      const detail = Math.min(3, detailLines(rowsRoom({ column: room, block: seen.block, titleLines, dense: true, text }, s), text));
      const block = pixels((foot + LABEL_LINE * text) * s) + (meterShown ? 0 : numbers);
      const words = Math.min(titleLines, drawn) * TITLE_PX * text + DOCK_PAD_DENSE_PX;
      const rows = Math.max(row, (TRAY_LABEL_LINE_PX + detail * LABEL_LINE) * text + TRAY_ROW_PAD_PX);
      const dock = Math.round(Math.min(room, pixels((words + rows) * s) + block));
      const numbersRow = meterShown ? seen.numbersRow : Math.round(numbers);
      seen = { dock, plan: steadied(seen.plan, dockWithNumbers(dock, numbersRow, meterShown)), block: steadied(seen.block, Math.round(block) + numbersTaken), numbersRow };
      layouts.push(`${meterShown ? "meter" : "numbers"}, reach ${reach}, title ${titleLines}, line ${detail}, dock ${dock}`);
    }
    return [...new Set(layouts.slice(-10))];
  }

  for (const s of [0.875, 1, 1.15, 1.3])
    it(`settles on one layout at every height of the column at the UI scale ${s}, whatever the text size, the title and the staging row`, () => {
      for (const text of [1, 1.15, 1.3])
        for (const density of [2.625, 3])
          for (const [title, drawn] of [["Aragorn · Response", 1], ["Player 1 · Aragorn · Response", 2]] as const)
            for (const staging of [null, 60, 88, 91])
              for (let foot = 62; foot <= 134; foot += 12)
                for (let column = 230; column <= 345; column += 1) {
                  const layouts = lastLayouts({ s, text, density }, { column, foot, title, drawn, staging });
                  if (layouts.length !== 1) expect.fail(`${title}, text ${text}, density ${density}, staging ${staging}, buttons ${foot}, column ${column}: ${layouts.join(" | ")}`);
                }
    });
});
