import { describe, expect, it } from "vitest";

import type { DockExtra } from "./buttons.tsx";
import { dockPills, MORE_ID, SORT_ID, titleRead, UNDO_ID } from "./extras.ts";

// The dock's quiet pills (docs/design-system-table.md, Command column; phase 22): Undo always shows, the others fold into More
// when more than two would show.
const pill = (testID: string): DockExtra => ({ label: testID, testID, onPress: () => undefined });
const undo = pill(UNDO_ID);
const read = pill("sheet-inspect");
const list = pill("sheet-list");
const actions = pill("table-actions");
const choose = pill("sheet-expand");
const ids = (items: readonly DockExtra[]) => items.map((item) => item.testID);

describe("dockPills", () => {
  it("shows nothing for no extras, and no More", () => {
    expect(dockPills([])).toEqual({ pills: [], more: [] });
  });

  it("puts Undo first and always out, however many others there are", () => {
    expect(ids(dockPills([undo, read]).pills)[0]).toBe(UNDO_ID);
    expect(ids(dockPills([read, list, actions, choose, undo]).pills)).toEqual([UNDO_ID]);
    expect(ids(dockPills([undo, read, list, actions, choose]).pills)).toEqual([UNDO_ID]);
  });

  it("keeps two or fewer others on the row, as they are", () => {
    expect(dockPills([undo]).more).toEqual([]);
    expect(ids(dockPills([read]).pills)).toEqual(["sheet-inspect"]);
    expect(ids(dockPills([undo, read, list]).pills)).toEqual([UNDO_ID, "sheet-inspect", "sheet-list"]);
    expect(dockPills([undo, read, list]).more).toEqual([]);
    expect(ids(dockPills([read, actions]).pills)).toEqual(["sheet-inspect", "table-actions"]);
  });

  it("folds three or more others into More, in order, Undo apart", () => {
    const folded = dockPills([undo, read, list, actions]);
    expect(ids(folded.pills)).toEqual([UNDO_ID]);
    expect(ids(folded.more)).toEqual(["sheet-inspect", "sheet-list", "table-actions"]);
    expect(ids(dockPills([read, list, actions, choose]).more)).toEqual(["sheet-inspect", "sheet-list", "table-actions", "sheet-expand"]);
  });

  it("counts Undo out of the fold: Undo and two others stay as they are", () => {
    expect(dockPills([undo, actions, choose]).more).toEqual([]);
  });

  it("keeps the More pill's test id for the flows", () => {
    expect(MORE_ID).toBe("dock-more-actions");
  });

  it("puts every pill, Undo first, behind More when the aids are folded, and nothing when there are none", () => {
    const folded = dockPills([undo, read], true);
    expect(folded.pills).toEqual([]);
    expect(ids(folded.more)).toEqual([UNDO_ID, "sheet-inspect"]);
    expect(dockPills([], true)).toEqual({ pills: [], more: [] });
    expect(ids(dockPills([undo, read], false).pills)).toEqual([UNDO_ID, "sheet-inspect"]);
  });
});

describe("Sort hand on the quiet row", () => {
  const sort = { ...pill(SORT_ID), label: "Sort" };
  const said = (id: string, label: string): DockExtra => ({ ...pill(id), label });
  const [undoWord, listWord, actionsWord] = [said(UNDO_ID, "Undo"), said("sheet-list", "List"), said("table-actions", "Actions (3)")];
  const phone = { width: 198, s: 1, text: 1 };

  it("is out, last, where the row holds it, and is not counted with the pills that fold", () => {
    expect(ids(dockPills([undoWord, listWord, sort], false, phone).pills)).toEqual([UNDO_ID, "sheet-list", SORT_ID]);
    expect(ids(dockPills([undoWord, listWord, actionsWord, sort], false, { ...phone, width: 320 }).pills)).toEqual([UNDO_ID, "sheet-list", "table-actions", SORT_ID]);
  });

  it("gives way where the row cannot hold it: the others stay as they were without it", () => {
    for (const others of [[undoWord, listWord, actionsWord], [undoWord, actionsWord], [undoWord]]) {
      const tight = { ...phone, width: 90 };
      expect(dockPills([...others, sort], false, tight)).toEqual(dockPills(others, false, tight));
    }
    expect(ids(dockPills([undoWord, listWord, actionsWord, sort], false, phone).pills)).toEqual([UNDO_ID, "sheet-list", "table-actions"]);
  });

  it("gives way beside a long Undo on a small phone (German and Italian at 140 and 145 pt)", () => {
    for (const [undoLabel, sortLabel] of [["Rückgängig", "Sortieren"], ["Annulla mossa", "Ordina"]] as const) {
      for (const width of [140, 145]) expect(ids(dockPills([said(UNDO_ID, undoLabel), said(SORT_ID, sortLabel)], false, { ...phone, width }).pills)).toEqual([UNDO_ID]);
    }
  });

  it("is last behind More when there is a More", () => {
    const folded = dockPills([undoWord, pill("sheet-inspect"), listWord, actionsWord, sort], false, phone);
    expect(ids(folded.pills)).toEqual([UNDO_ID]);
    expect(ids(folded.more)).toEqual(["sheet-inspect", "sheet-list", "table-actions", SORT_ID]);
  });

  it("makes no More of its own", () => {
    expect(dockPills([sort], true)).toEqual({ pills: [], more: [] });
  });
});

describe("the dock's title", () => {
  it("opens the card Read opens, and nothing when the moment names no card (user request, 2026-11-08)", () => {
    expect(titleRead([undo, read, list])).toBe(read.onPress);
    expect(titleRead([undo, list])).toBeUndefined();
  });
});
