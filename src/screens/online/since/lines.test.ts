// The lines of Since your last move (lines.ts): oldest first, at most eight, the older ones counted, and a move with no words left out.
import { describe, expect, it } from "vitest";

import type { OtherMove } from "../../../campaign/online";
import { moveWordsOf } from "../decision/words";
import { MOST_LINES, sinceLines } from "./lines";

const move = (n: number, type: "Pass" | "DeclineTravel" | "Keep" | "Distribute" = "Pass"): OtherMove => ({ n, intent: { type } as never });
const words = (intent: Parameters<typeof moveWordsOf>[0]) => moveWordsOf(intent, (id) => id);

describe("sinceLines", () => {
  it("lists the moves in the table's words, oldest first", () => {
    expect(sinceLines([move(3), move(5, "DeclineTravel")], words)).toEqual({ earlier: 0, lines: [{ n: 3, text: "Passed" }, { n: 5, text: "Did not travel" }] });
  });

  it("is null when no move has words, so the sheet does not show", () => {
    expect(sinceLines([], words)).toBeNull();
    expect(sinceLines([{ n: 2, intent: { type: "SetThreat" } as never }], words)).toBeNull();
  });

  it("leaves out a move the table has no words for", () => {
    expect(sinceLines([move(1), { n: 2, intent: { type: "SetThreat" } as never }, move(3, "Keep")], words)?.lines.map((line) => line.n)).toEqual([1, 3]);
  });

  it("shows eight lines at most and counts the older ones for the fold", () => {
    const many = Array.from({ length: 11 }, (_, index) => move(index + 1));
    const shown = sinceLines(many, words);
    expect(MOST_LINES).toBe(8);
    expect(shown?.earlier).toBe(3);
    expect(shown?.lines.map((line) => line.n)).toEqual([4, 5, 6, 7, 8, 9, 10, 11]);
    expect(sinceLines(many.slice(0, 8), words)?.earlier).toBe(0);
    expect(sinceLines(many.slice(0, 9), words)).toMatchObject({ earlier: 1 });
  });

  it("counts only the moves that have words toward the fold", () => {
    const mixed = [...Array.from({ length: 9 }, (_, index) => move(index + 1)), { n: 10, intent: { type: "SetThreat" } as never }];
    expect(sinceLines(mixed, words)?.earlier).toBe(1);
  });
});
