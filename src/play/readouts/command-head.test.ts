import { describe, expect, it } from "vitest";

import { dockWithNumbers, HEAD_COMPACT, headHeight, headPlan, headRoom, METER_FULL_LEAST, METER_MOST, NUMBERS_ROW, MOVE_FULL, MOVE_GAP, MOVE_ROW, MOVE_STRIP, MOVE_STRIP_GAP, movePlan, moveRoom } from "./command-head.ts";

describe("headPlan", () => {
  it("gives way by height: the full meter, then the compact one, then nothing", () => {
    expect(headPlan(HEAD_COMPACT - 1)).toBe("hidden");
    expect(headPlan(HEAD_COMPACT)).toBe("compact");
    expect(headPlan(METER_FULL_LEAST - 1)).toBe("compact");
    expect(headPlan(METER_FULL_LEAST)).toBe("full");
  });

  it("scales its thresholds with the UI scale", () => {
    expect(headPlan(HEAD_COMPACT * 1.15 - 1, 1.15)).toBe("hidden");
    expect(headPlan(METER_FULL_LEAST * 1.15 - 1, 1.15)).toBe("compact");
    expect(headPlan(METER_FULL_LEAST * 1.15, 1.15)).toBe("full");
  });

  it("draws nothing outside the Quest phase, whatever the room", () => {
    expect(headPlan(400, 1, false)).toBe("hidden");
  });
});

describe("headRoom", () => {
  it("is the column less the foot, the dock and the gap, never negative", () => {
    expect(headRoom(300, 8, 150, 4, 0)).toBe(138);
    expect(headRoom(100, 8, 150, 4, 0)).toBe(0);
    // Less what a covered row holds at the column's top.
    expect(headRoom(300, 8, 150, 4, 100)).toBe(38);
  });
});

describe("dockWithNumbers", () => {
  it("gives one dock height whether or not the meter has taken the numbers row", () => {
    const tall = 180;
    // Planned against it, the head's verdict is the same with the row (meter off) and without it (meter on).
    const verdict = (measured: number, dropped: boolean) => headPlan(headRoom(400, 8, dockWithNumbers(measured, NUMBERS_ROW, dropped), 4, 0));
    for (const column of [300, 340, 360, 400]) {
      const planned = (measured: number, dropped: boolean) => headRoom(column, 8, dockWithNumbers(measured, NUMBERS_ROW, dropped), 4, 0);
      expect(planned(tall, false)).toBe(planned(tall - NUMBERS_ROW, true));
    }
    expect(verdict(tall, false)).toBe(verdict(tall - NUMBERS_ROW, true));
  });
});

describe("headHeight", () => {
  it("is the full meter up to its tallest with its padding, the compact meter's whole room, and nothing hidden", () => {
    expect(headHeight("full", 400)).toBe(METER_MOST + 2);
    expect(headHeight("full", 150)).toBe(152);
    expect(headHeight("compact", 70)).toBe(70);
    expect(headHeight("hidden", 400)).toBe(0);
  });
});

describe("movePlan", () => {
  it("gives the last move's line what the meter's mode leaves: whole, folded, or folded over the covered band", () => {
    // No meter: the whole line from 81 pt, the folded one from 55.
    expect(movePlan(81, 81, "hidden")).toEqual({ mode: "full", inside: true });
    expect(movePlan(60, 60, "hidden")).toEqual({ mode: "row", inside: true });
    // A full meter keeps its least height; the line takes the rest.
    expect(movePlan(181, 181, "full")).toEqual({ mode: "full", inside: true });
    expect(movePlan(160, 160, "full")).toEqual({ mode: "row", inside: true });
    // The head has no room under a covered row, but the column is free above the dock: the folded line stands there.
    expect(movePlan(30, 110, "hidden")).toEqual({ mode: "row", inside: false });
    // A compact meter takes all of the head's room; the line needs its row above it.
    expect(movePlan(60, 120, "compact")).toEqual({ mode: "row", inside: false });
    expect(movePlan(60, 80, "compact")).toEqual({ mode: "hidden", inside: false });
    // A dock that fills the column leaves nothing.
    expect(movePlan(0, 10, "hidden")).toEqual({ mode: "hidden", inside: false });
  });

  it("draws the meter compact before it drops the line, and keeps the meter whole where the line has a band", () => {
    // A 667 x 375 phone in the Quest phase: a full meter in 105 pt (at 1) with no covered band.
    expect(movePlan(105, 105, "full")).toEqual({ mode: "row", inside: true, compact: true });
    expect(moveRoom(movePlan(105, 105, "full"))).toBe(MOVE_ROW + MOVE_GAP);
    const strip = MOVE_STRIP + MOVE_STRIP_GAP;
    expect(movePlan(HEAD_COMPACT + strip, HEAD_COMPACT + strip, "compact")).toEqual({ mode: "strip", inside: true, compact: true });
    expect(moveRoom({ mode: "strip", inside: true, compact: true })).toBe(strip);
    expect(movePlan(HEAD_COMPACT + strip - 1, HEAD_COMPACT + strip - 1, "compact").mode).toBe("hidden");
    // A band above the meter: the meter keeps its size.
    expect(movePlan(105, 105 + strip, "full")).toEqual({ mode: "strip", inside: false });
  });

  it("folds to a strip of one row where the free band holds less than the folded line", () => {
    const strip = MOVE_STRIP + MOVE_STRIP_GAP;
    expect(movePlan(0, strip, "hidden")).toEqual({ mode: "strip", inside: false });
    expect(movePlan(0, strip - 1, "hidden")).toEqual({ mode: "hidden", inside: false });
    expect(movePlan(0, MOVE_ROW + MOVE_GAP - 1, "hidden").mode).toBe("strip");
    // Beside a compact meter the strip needs its band above the meter's room.
    expect(movePlan(60, 60 + strip, "compact")).toEqual({ mode: "strip", inside: false });
    // A larger text size makes the strip taller, never the gap.
    expect(movePlan(0, strip, "hidden", 1, 1.3).mode).toBe("hidden");
    expect(movePlan(0, MOVE_STRIP * 1.3 + MOVE_STRIP_GAP, "hidden", 1, 1.3).mode).toBe("strip");
    // It takes no room of the head.
    expect(moveRoom({ mode: "strip", inside: false })).toBe(0);
  });

  it("scales with the UI and takes room of the head only when it stands inside it", () => {
    expect(movePlan(81 * 1.3 - 1, 200, "hidden", 1.3).mode).toBe("row");
    // A larger text size needs more room for the same line.
    expect(movePlan(81, 81, "hidden", 1, 1.3).mode).toBe("row");
    expect(moveRoom({ mode: "row", inside: true }, 1, 2)).toBe(MOVE_ROW * 2 + MOVE_GAP);
    expect(moveRoom({ mode: "full", inside: true })).toBe(MOVE_FULL + MOVE_GAP);
    expect(moveRoom({ mode: "row", inside: true }, 2)).toBe((MOVE_ROW + MOVE_GAP) * 2);
    expect(moveRoom({ mode: "row", inside: false })).toBe(0);
    expect(moveRoom({ mode: "hidden", inside: false })).toBe(0);
  });
});
