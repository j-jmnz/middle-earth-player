// The words of Since your last move (words.ts).
import { describe, expect, it } from "vitest";

import { earlierMoves, sinceKicker, sinceLabel } from "./words";
import { wordsNow } from "../../../ui/words";

describe("Since your last move's words", () => {
  it("names the sheet and its one button", () => {
    expect(wordsNow().onSiSinceTitle).toBe("Since your last move");
    expect(wordsNow().onSiSinceShow).toBe("Show the table");
  });

  it("folds the older moves into one line that counts them", () => {
    expect(earlierMoves(1, wordsNow())).toBe("and 1 earlier move");
    expect(earlierMoves(4, wordsNow())).toBe("and 4 earlier moves");
  });

  it("heads the sheet with the round and the phase, and none in the setup", () => {
    expect(sinceKicker(3, "Combat", wordsNow())).toBe("Round 3 · Combat");
    expect(sinceKicker(0, "Setup", wordsNow())).toBeNull();
  });

  it("tells a screen reader how many moves the sheet lists", () => {
    expect(sinceLabel(1, wordsNow())).toBe("Since your last move, 1 move");
    expect(sinceLabel(5, wordsNow())).toBe("Since your last move, 5 moves");
  });
});
