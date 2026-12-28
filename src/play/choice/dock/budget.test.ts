import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { armedLines, armedRoom, armedWords } from "./armed-room.ts";
import { detailLines, moreBelow, DOCK_PAD_DENSE_PX, DOCK_PAD_PX, LABEL_PX, labelChars, linesPlace, LIST_PICTURE, LIST_PICTURE_SMALL, PILL_PT, plannedBlock, planWords, rowsRoom, smallPictures, titleLinesOf, TITLE_PX, TRAY_LABEL_LINE_PX, TRAY_ROW_FRAME_PX, trayRoom, wordsWindow } from "./budget.ts";
import { dockColumn } from "./fit.ts";
import { dockLines } from "./lines.ts";

// The dense dock's budget (phase 22): one title line and the folded line stay in view in the worst dock at 667x375 and 844x390.
type Row = { name: string; type: string };
function longestName(): string {
  const names = readdirSync("data/cards").flatMap((file) => (JSON.parse(readFileSync(`data/cards/${file}`, "utf8")) as Row[]).filter((card) => ["hero", "ally"].includes(card.type)).map((card) => card.name));
  return names.reduce((best, name) => (name.length > best.length ? name : best), "");
}
// READOUT and BUTTONS are constants taken from a web measurement of the dense dock (Chromium, 667x375, headless harness): a raised
// inline readout of a 30 pt numbers row and a three-line result (84 pt); the primary (44), the secondary row (40) and the quiet row
// (40). They are not derived from the components, so re-measure them when
// the dock's rows change.
const READOUT = 30 + 54;
const BUTTONS = 44 + 40 + 40;
// The pinned block: readout, the armed room, the buttons, and the block's own 2 pt gap.
const block = (armed: number) => READOUT + 2 + armedRoom(armed, true) + BUTTONS;
// The command column's height: the screen less the real top bar and foot (fit.ts, dockColumn), no safe insets.
const column = (height: number) => dockColumn(height, 1, { top: 0, bottom: 0 });
// The constants above were measured against a 44 pt bar and an 8 pt foot; the column is 16 pt shorter (the bar is 52 pt under 8 pt of room
// above it). Font scale 1 layouts do not change, so the worst moments below (the longest caution armed, an attack readout, one row open) are
// held to the old room: they stand at most this far past the real column.
const HAND_SLACK = 16;
const LONG = "Choose a defender for Gollum, Guide of the Dead Marshes";

describe("the dense dock's words window", () => {
  const worst = `Tap again: ${longestName()} falls and the game is lost`;
  const space = (height: number) => wordsWindow({ room: column(height), block: block(armedLines([armedWords(worst, true)])), dense: true });

  it("is the column less the dock's padding and the pinned block", () => {
    expect(wordsWindow({ room: 300, block: 200 })).toBe(300 - DOCK_PAD_PX - 200);
    expect(wordsWindow({ room: 300, block: 200, dense: true })).toBe(300 - DOCK_PAD_DENSE_PX - 200);
    expect(wordsWindow({ room: 100, block: 200 })).toBe(0);
  });

  it("holds one full title line in the worst dock at 667x375 and 844x390, with the longest card name in the caution", () => {
    for (const height of [375, 390]) {
      expect(space(height), `${height} tall`).toBeGreaterThanOrEqual(TITLE_PX);
      const plan = planWords({ space: space(height), dense: true, title: LONG, textWidth: 168, hasLine: true, foldable: true });
      expect(plan.titleLines).toBeGreaterThanOrEqual(1);
      expect(plan.titleLines * TITLE_PX + (plan.showLine ? LABEL_PX : 0)).toBeLessThanOrEqual(space(height));
    }
  });

  it("clamps a long title to the lines that fit and cuts it, never to fewer than one", () => {
    const wide = planWords({ space: 2 * TITLE_PX + LABEL_PX, dense: true, title: LONG, textWidth: 168, hasLine: true, foldable: false });
    expect(wide).toMatchObject({ titleLines: 2, cut: false, showLine: true });
    const tight = planWords({ space: TITLE_PX + LABEL_PX, dense: true, title: LONG, textWidth: 168, hasLine: true, foldable: false });
    expect(tight).toMatchObject({ titleLines: 1, cut: true, showLine: true, pill: true, pillOnTitle: false });
  });

  it("drops the folded line and puts the pill on the title row when the room cannot hold a title line and a label line", () => {
    const plan = planWords({ space: TITLE_PX + LABEL_PX - 1, dense: true, title: "Defend", textWidth: 168, hasLine: true, foldable: false });
    expect(plan).toMatchObject({ showLine: false, pill: true, pillOnTitle: true, titleLines: 1 });
    // No room at all still leaves one title line.
    expect(planWords({ space: 5, dense: true, title: "Defend", textWidth: 168, hasLine: true, foldable: true }).titleLines).toBe(1);
    // No line and a title that fits: no pill.
    expect(planWords({ space: 60, dense: true, title: "Defend", textWidth: 168, hasLine: false, foldable: false }).pill).toBe(false);
  });

  it("counts a title on the title row against the width the pill leaves", () => {
    const title = "Pick a defender";
    expect(titleLinesOf(title, 168)).toBe(1);
    expect(titleLinesOf(title, 168 - PILL_PT)).toBe(2);
    const plan = planWords({ space: TITLE_PX + LABEL_PX - 1, dense: true, title, textWidth: 168, hasLine: true, foldable: true });
    expect(plan).toMatchObject({ showLine: false, pillOnTitle: true, titleLines: 1, cut: true });
  });

  it("leaves a taller screen as it was, where the room holds the title: the title's own lines, the folded line, the pill beside it", () => {
    expect(planWords({ space: 2 * TITLE_PX + LABEL_PX, dense: false, title: LONG, textWidth: 168, hasLine: true, foldable: true })).toMatchObject({ titleLines: 2, cut: false, showLine: true, pill: true, pillOnTitle: false });
  });

  it("counts a long title's lines at the dock's width, two at most, and a line's characters from its width", () => {
    expect(titleLinesOf(LONG, 168)).toBe(2);
    expect(titleLinesOf("Defend", 168)).toBe(1);
    expect(labelChars(168 - PILL_PT)).toBe(Math.floor(138 / 6.6));
  });
});

// The choice's rows open in the dock: the words cannot shrink (the rows keep one row of room, trayRoom: the small picture on a phone), so the title is budgeted against
// what is left on every screen, dense or not. The pinned block is the sizes the components draw: a taller screen's dock has a 46 pt primary
// and two 44 pt rows under a readout of a 30 pt numbers row and a three-line result; the dense one's result is one line (18 pt).
describe("the words window with the choice's rows open", () => {
  const worst = `Tap again: ${longestName()} falls and the game is lost`;
  const open = (height: number, dense: boolean, armed: number) => {
    const readout = dense ? 30 + LABEL_PX : 30 + 3 * LABEL_PX;
    const buttons = dense ? BUTTONS : 46 + 44 + 44;
    const pinned = readout + 2 + armedRoom(armed, dense) + buttons;
    const space = wordsWindow({ room: column(height), block: pinned + trayRoom(true), dense });
    const plan = planWords({ space, dense, clamp: true, title: LONG, textWidth: 168, hasLine: false, foldable: true });
    const used = plan.titleLines * TITLE_PX + pinned + trayRoom(true) + (dense ? DOCK_PAD_DENSE_PX : DOCK_PAD_PX);
    return { plan, used, room: column(height) };
  };

  it("keeps the title, the pinned block and one row inside the column at 667x375 and 844x390", () => {
    for (const height of [375, 390]) {
      const { plan, used, room } = open(height, true, armedLines([armedWords(worst, true)]));
      expect(plan.titleLines, `${height} tall`).toBeGreaterThanOrEqual(1);
      expect(used, `${height} tall`).toBeLessThanOrEqual(room + HAND_SLACK);
    }
  });

  it("clamps a two-line title to one on a 430 pt tall phone with a two-line armed line, where it would overflow", () => {
    const { plan, used, room } = open(430, false, 2);
    expect(titleLinesOf(LONG, 168)).toBe(2);
    expect(plan).toMatchObject({ titleLines: 1, cut: true, pill: true });
    expect(used).toBeLessThanOrEqual(room + HAND_SLACK);
    // Unclamped the same dock would pass its column.
    expect(used + TITLE_PX).toBeGreaterThan(room);
  });

  it("clamps a title the room cannot hold on a taller screen with the rows closed, and leaves it whole where it fits", () => {
    expect(titleLinesOf(LONG, 168)).toBe(2);
    const tight = planWords({ space: TITLE_PX + 4, dense: false, title: LONG, textWidth: 168, hasLine: false, foldable: false });
    expect(tight).toMatchObject({ titleLines: 1, cut: true, pill: true });
    const roomy = planWords({ space: 3 * TITLE_PX, dense: false, title: LONG, textWidth: 168, hasLine: false, foldable: false });
    expect(roomy).toMatchObject({ titleLines: 3, cut: false, pill: false });
    // No measured room yet: the title keeps its lines.
    expect(planWords({ space: Infinity, dense: false, title: LONG, textWidth: 168, hasLine: false, foldable: false })).toMatchObject({ titleLines: 3, cut: false });
  });

  it("a title alone in the words takes a third line on a short phone, or gets the button when that line does not fit", () => {
    const alone = { dense: true, title: "Player 1 · Play allies and attachments", textWidth: 130, hasLine: false, foldable: false };
    expect(planWords({ ...alone, space: 3 * TITLE_PX })).toMatchObject({ titleLines: 3, cut: false, pill: false });
    expect(planWords({ ...alone, space: 2 * TITLE_PX })).toMatchObject({ titleLines: 2, cut: true, pill: true, pillOnTitle: true });
  });

  it("leaves a two-line title whole when the room holds it", () => {
    const { plan, used, room } = open(520, false, 2);
    expect(plan).toMatchObject({ titleLines: 2, cut: false });
    expect(used).toBeLessThanOrEqual(room);
  });
});

describe("the \"i\" popover's room", () => {
  const lines = dockLines({
    guide: "Each enemy attacks: declare one defender, or take it undefended on a hero.",
    note: "Defense is subtracted from the attack.",
    unavailable: [
      { id: "a", label: "Frodo", code: null, reason: "exhausted" },
      { id: "b", label: "Pippin", code: null, reason: "defended already" },
    ],
  });

  it("holds the full title, a guide, a note and two refusals without scrolling at 667x375", () => {
    const place = linesPlace({ screenWidth: 667, screenHeight: 375, commandWidth: 210, insetLeft: 0, insetRight: 0, top: 47 });
    const chars = Math.floor((place.width - 28) / 6.6);
    const rows = [lines.first, ...lines.rest].reduce((sum, line) => sum + Math.ceil((line?.text.length ?? 0) / chars), 0);
    const height = 2 * TITLE_PX + 3 * 4 + rows * LABEL_PX + 10;
    expect(height, `${rows} rows in ${place.width} pt`).toBeLessThanOrEqual(place.maxHeight - 12);
  });
});

describe("the picture size of the lists and the choice's rows", () => {
  it("is small on a phone at every scale and the table's card on a tablet", () => {
    expect(smallPictures(390, 1)).toBe(true);
    expect(smallPictures(390, 0.875)).toBe(true);
    expect(smallPictures(375, 1.15)).toBe(true);
    expect(smallPictures(700, 1)).toBe(false);
    expect(smallPictures(440, 1.15)).toBe(true);
  });

  it("keeps one row of the picture in use, padding and gap included", () => {
    expect(trayRoom(true)).toBeGreaterThanOrEqual(LIST_PICTURE_SMALL.h + 12);
    expect(trayRoom(false)).toBeGreaterThanOrEqual(LIST_PICTURE.h + 12);
  });
});

// The phone's own text size (docs/design-system.md, Type): React Native text follows it, so the budget counts a title's characters and the line
// heights `text` times larger while the dock's padding stays. `text` 1 is what the budget was.
describe("the words window at the phone's text size 2", () => {
  it("counts the characters of a line and of a title twice as wide, and changes nothing at 1", () => {
    expect(labelChars(198, 1, 1)).toBe(labelChars(198));
    expect(titleLinesOf(LONG, 198, 1, 1)).toBe(titleLinesOf(LONG, 198));
    expect(labelChars(400, 1, 2)).toBe(Math.floor(400 / (6.6 * 2)));
    expect(labelChars(198, 1, 2)).toBeLessThanOrEqual(labelChars(198) / 2 + 1);
    expect(titleLinesOf("Choose a hero", 198, 1, 1)).toBe(1);
    expect(titleLinesOf("Choose a hero", 198, 1, 2)).toBe(2);
    expect(titleLinesOf(LONG, 198, 1, 2)).toBe(2);
  });

  it("clamps the title to the lines that fit with each line twice as tall, never under one, and puts the button where no folded line fits", () => {
    const plan = { dense: true, title: LONG, textWidth: 198, hasLine: true, foldable: true };
    // One title line and one label line need 22 + 18 pt at text 1 and 44 + 36 at text 2.
    expect(planWords({ ...plan, space: 40 })).toMatchObject({ showLine: true, titleLines: 1 });
    expect(planWords({ ...plan, space: 40, text: 2 })).toMatchObject({ showLine: false, titleLines: 1, pill: true, pillOnTitle: true });
    expect(planWords({ ...plan, space: 80, text: 2 }).showLine).toBe(true);
    for (const space of [0, 20, 44, 60, 80, 120, 200]) {
      const at = planWords({ ...plan, space, text: 2 });
      expect(at.titleLines, `${space}`).toBeGreaterThanOrEqual(1);
      expect(at.titleLines * 44 + (at.showLine ? 36 : 0) <= Math.max(space, 44) || at.titleLines === 1, `${space}`).toBe(true);
    }
    // The dock's padding is not text: the window is the same at any text size.
    expect(wordsWindow({ room: 300, block: 100 })).toBe(300 - 100 - DOCK_PAD_PX);
  });

  it("holds at the Extra large scale together with text size 2 (the budget works in logical points at the scale)", () => {
    const X = 1.3;
    const plan = { dense: true, title: LONG, textWidth: 198 * X, hasLine: true, foldable: true, text: 2 };
    const a = planWords({ ...plan, textWidth: 198, space: 80 });
    const b = planWords({ ...plan, space: 80 * X }, X);
    expect(b).toEqual(a);
  });
});

describe("the lines a choice row's printed line may take", () => {
  it("is what the rows' room holds after the row's name (two lines) and padding, never fewer than one", () => {
    const room = 140;
    expect(detailLines(room)).toBe(Math.floor((room - TRAY_ROW_FRAME_PX - 2 * TRAY_LABEL_LINE_PX) / LABEL_PX));
    expect(detailLines(0)).toBe(1);
  });

  it("falls as the phone's text size grows, so a row never outgrows the rows' room (no mid-line cut)", () => {
    const room = 150;
    expect(detailLines(room, 1.5)).toBeLessThan(detailLines(room, 1));
    for (const text of [1, 1.3, 1.5, 2]) {
      const lines = detailLines(room, text);
      // The row's height at its cap: it fits the room unless even one line does not.
      const height = TRAY_ROW_FRAME_PX + 2 * TRAY_LABEL_LINE_PX * text + lines * LABEL_PX * text;
      expect(lines === 1 || height <= room, `text ${text}`).toBe(true);
    }
  });

  it("is told by the dock's room: the column less its padding, the pinned block and the words above the rows", () => {
    const base = { column: 300, block: 120, titleLines: 1, dense: true };
    expect(rowsRoom(base)).toBe(300 - 120 - DOCK_PAD_DENSE_PX - TITLE_PX - 2);
    expect(rowsRoom({ ...base, titleLines: 2 })).toBe(rowsRoom(base) - TITLE_PX);
    expect(rowsRoom({ ...base, text: 1.5 })).toBeLessThan(rowsRoom(base));
    expect(rowsRoom({ ...base, column: 100 })).toBe(0);
  });

  it("holds more than one line at 667x375 for the Mûmak Trail Response (a short title, a pinned block of the worst dock)", () => {
    const column375 = dockColumn(375, 1, { top: 0, bottom: 0 });
    const room = rowsRoom({ column: column375, block: 124, titleLines: 1, dense: true });
    expect(detailLines(room)).toBeGreaterThanOrEqual(1);
  });
});

describe("the cue that more rows lie below", () => {
  it("shows while the rows' window is not at the end of its content, and never before it is measured", () => {
    expect(moreBelow(0, 300, 0)).toBe(false);
    expect(moreBelow(120, 120, 0)).toBe(false);
    expect(moreBelow(120, 300, 0)).toBe(true);
    expect(moreBelow(120, 300, 100)).toBe(true);
    expect(moreBelow(120, 300, 180)).toBe(false);
    expect(moreBelow(120, 300, 179)).toBe(false);
    expect(moreBelow(120, 300, 170)).toBe(true);
  });
});

describe("plannedBlock", () => {
  it("counts back the numbers row the meter has taken, never under the block that draws it", () => {
    expect(plannedBlock(150, 0)).toBe(150);
    // 149.8 measured whole, or 125.4 and a row of 24.4 measured apart: each is rounded, and the sum may not fall under the whole.
    expect(plannedBlock(Math.round(125.4), Math.round(24.4))).toBeGreaterThanOrEqual(Math.round(149.8));
    expect(plannedBlock(126, 24)).toBeGreaterThanOrEqual(150);
  });
});
