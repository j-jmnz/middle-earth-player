import { describe, expect, it } from "vitest";

import { groupBounds, groupMoveChoices, moveChoices, moveItem, nearestSlot, nearestSlotIn, shiftsFor, shiftsIn, type SlotRect } from "./order.ts";

const column: SlotRect[] = [
  { x: 0, y: 0, width: 100, height: 50 },
  { x: 0, y: 50, width: 100, height: 70 },
  { x: 0, y: 120, width: 100, height: 50 },
];
const grid: SlotRect[] = [
  { x: 0, y: 0, width: 100, height: 100 },
  { x: 100, y: 0, width: 100, height: 100 },
  { x: 0, y: 100, width: 100, height: 100 },
  { x: 100, y: 100, width: 100, height: 100 },
];

describe("moveItem", () => {
  it("moves a deck later and earlier without touching the input", () => {
    const ids = ["a", "b", "c", "d"];
    expect(moveItem(ids, 0, 2)).toEqual(["b", "c", "a", "d"]);
    expect(moveItem(ids, 3, 1)).toEqual(["a", "d", "b", "c"]);
    expect(ids).toEqual(["a", "b", "c", "d"]);
  });

  it("clamps the target and keeps the order when nothing moves", () => {
    expect(moveItem(["a", "b", "c"], 0, 9)).toEqual(["b", "c", "a"]);
    expect(moveItem(["a", "b", "c"], 2, -4)).toEqual(["c", "a", "b"]);
    expect(moveItem(["a", "b"], 1, 1)).toEqual(["a", "b"]);
    expect(moveItem(["a", "b"], 5, 0)).toEqual(["a", "b"]);
  });
});

describe("nearestSlot", () => {
  it("picks the slot by row and column", () => {
    expect(nearestSlot(grid, 150, 20)).toBe(1);
    expect(nearestSlot(grid, 30, 180)).toBe(2);
    expect(nearestSlot(grid, 500, 500)).toBe(3);
    expect(nearestSlot(grid, -40, -40)).toBe(0);
  });
});

describe("shiftsFor", () => {
  it("packs one column under the held deck, whatever the heights", () => {
    const shifts = shiftsFor(column, 0, 2);
    // Order becomes 1, 2, 0: deck 1 at the top, deck 2 under it, deck 0 last.
    expect(shifts[1]).toEqual({ x: 0, y: -50 });
    expect(shifts[2]).toEqual({ x: 0, y: -50 });
    expect(shifts[0]).toEqual({ x: 0, y: 170 - 50 });
  });

  it("moves nothing when the deck is held over its own slot", () => {
    expect(shiftsFor(column, 1, 1)).toEqual([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }]);
  });

  it("sends a grid's decks to the neighbouring slot, across rows", () => {
    const shifts = shiftsFor(grid, 3, 1);
    // Order becomes 0, 3, 1, 2.
    expect(shifts[0]).toEqual({ x: 0, y: 0 });
    expect(shifts[3]).toEqual({ x: 0, y: -100 });
    expect(shifts[1]).toEqual({ x: -100, y: 100 });
    expect(shifts[2]).toEqual({ x: 100, y: 0 });
  });
});

describe("moveChoices", () => {
  it("enables each direction that has room", () => {
    expect(moveChoices(0, 3)).toEqual({ up: false, down: true });
    expect(moveChoices(1, 3)).toEqual({ up: true, down: true });
    expect(moveChoices(2, 3)).toEqual({ up: true, down: false });
  });
  it("enables nothing for one deck or a deck not in the list", () => {
    expect(moveChoices(0, 1)).toEqual({ up: false, down: false });
    expect(moveChoices(-1, 3)).toEqual({ up: false, down: false });
  });
});

describe("groups", () => {
  // Two favourites, a heading's gap, then three other decks in one column.
  const listed: SlotRect[] = [
    { x: 0, y: 0, width: 100, height: 50 },
    { x: 0, y: 50, width: 100, height: 50 },
    { x: 0, y: 140, width: 100, height: 50 },
    { x: 0, y: 190, width: 100, height: 50 },
    { x: 0, y: 240, width: 100, height: 50 },
  ];
  const groups = [0, 0, 1, 1, 1];

  it("bounds a deck to its own group", () => {
    expect(groupBounds(groups, 1)).toEqual({ start: 0, end: 2 });
    expect(groupBounds(groups, 2)).toEqual({ start: 2, end: 5 });
    expect(groupBounds([1, 1], 0)).toEqual({ start: 0, end: 2 });
  });

  it("offers Move up and Move down only inside the group", () => {
    expect(groupMoveChoices(groups, 0)).toEqual({ up: false, down: true });
    expect(groupMoveChoices(groups, 1)).toEqual({ up: true, down: false });
    expect(groupMoveChoices(groups, 2)).toEqual({ up: false, down: true });
    expect(groupMoveChoices(groups, 4)).toEqual({ up: true, down: false });
    expect(groupMoveChoices(groups, 7)).toEqual({ up: false, down: false });
  });

  it("lands a dragged deck in its own group even when held over the other", () => {
    // The last deck held over the first favourite stays below the heading, at the top of its group.
    expect(nearestSlotIn(listed, 2, 5, 50, 10)).toBe(2);
    expect(nearestSlotIn(listed, 0, 2, 50, 260)).toBe(1);
  });

  it("keeps each group in its own slots in a grid, with the heading on a row of its own", () => {
    // Three favourites in two columns (the third alone on its row), the heading's row, then three other decks.
    const cell = (x: number, y: number): SlotRect => ({ x, y, width: 100, height: 100 });
    const cells = [cell(0, 0), cell(100, 0), cell(0, 100), cell(0, 240), cell(100, 240), cell(0, 340)];
    const grouped = [0, 0, 0, 1, 1, 1];
    const { start, end } = groupBounds(grouped, 5);
    expect({ start, end }).toEqual({ start: 3, end: 6 });
    // Held over the favourites, the last deck still lands in a slot of its own group.
    expect(nearestSlotIn(cells, start, end, 50, 150)).toBe(3);
    expect(nearestSlotIn(cells, start, end, 150, 150)).toBe(4);
    expect(shiftsIn(cells, start, end, 5, 3)).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: -100, y: 100 },
      { x: 0, y: -100 },
    ]);
  });

  it("shifts only the group's decks, and keeps the heading's gap", () => {
    expect(shiftsIn(listed, 2, 5, 4, 2)).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: 0 },
      { x: 0, y: 50 },
      { x: 0, y: 50 },
      { x: 0, y: -100 },
    ]);
  });
});
