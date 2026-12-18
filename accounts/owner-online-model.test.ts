// The online games' figures of the owner's statistics page (owner-online-model.ts), which the browser works out from the ends the room server told.
import { describe, expect, it } from "vitest";

import type { OwnerOnline } from "../stats/owner-types.ts";
import { END_WORDS, endRows, endWords, onlineIn, onlineRates, onlineSeries } from "./owner-online-model.ts";

const base: OwnerOnline = { day: "2026-12-16", scenario: "passage-through-mirkwood", difficulty: "Normal", isPublic: false, end: "won", cause: null, rounds: 6, minutes: 50 };
const ends: OwnerOnline[] = [
  base,
  { ...base, day: "2026-12-17", end: "lost", cause: "threat" },
  { ...base, day: "2026-12-17", end: "lost", cause: "threat", isPublic: true },
  { ...base, day: "2026-12-17", end: "lost", cause: null },
  { ...base, day: "2026-12-18", end: "abandoned", rounds: null, minutes: null },
  { ...base, day: "2026-12-14", end: "resigned", scenario: "journey-along-the-anduin" },
];

describe("the online figures", () => {
  it("names every end kind the stats Worker keeps", () => {
    expect(END_WORDS.map(([kind]) => kind)).toEqual(["won", "lost", "resigned", "stopped", "taken", "ended", "abandoned"]);
    expect(endWords("taken")).toBe("Seat taken over");
    expect(endWords("new")).toBe("new");
  });

  it("keeps the ends of a range", () => {
    expect(onlineIn(ends, "2026-12-17")).toHaveLength(4);
    expect(onlineIn(ends, "")).toHaveLength(6);
  });

  it("counts each end in the page's order, the lost ones by cause, the most first", () => {
    expect(endRows(ends).map((row) => [row.label, row.n])).toEqual([
      ["Won", 1],
      ["Lost: threat", 2],
      ["Lost: not known", 1],
      ["Resigned", 1],
      ["Abandoned", 1],
    ]);
  });

  it("splits each day into won, lost or resigned, and not finished, with empty days kept", () => {
    expect(onlineSeries(ends, "2026-12-15", "2026-12-18")).toEqual([
      { key: "2026-12-15", won: 0, lost: 0, open: 0 },
      { key: "2026-12-16", won: 1, lost: 0, open: 0 },
      { key: "2026-12-17", won: 0, lost: 3, open: 0 },
      { key: "2026-12-18", won: 0, lost: 0, open: 1 },
    ]);
  });

  it("gives the games and wins by a field, the most games first", () => {
    expect(onlineRates(ends, (end) => (end.isPublic ? "public" : "private"))).toEqual([
      { key: "private", games: 5, wins: 1 },
      { key: "public", games: 1, wins: 0 },
    ]);
  });
});
