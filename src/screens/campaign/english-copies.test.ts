// The campaign layer imports no UI, so it keeps English copies of the words it defaults to (carry-words.ts, xp-view.ts). They must equal the English words table the screens fill in.
import { describe, expect, it } from "vitest";

import { ENGLISH_CARRY } from "../../campaign/carry-words";
import { ENGLISH_XP } from "../../campaign/xp-view";
import { TABLES, type Words } from "../../ui/words";
import { xpSay } from "../data/xp-say";
import { carryTable } from "./carry-words";

const SAMPLES: unknown[][] = [[], [1], [2, 5], ["Frodo", 3, 4], ["Boromir"]];

// Every entry of `copy` says what the table's entry says, for strings and for functions over a few arguments.
function sameWords(copy: Record<string, unknown>, table: Record<string, unknown>): void {
  for (const [key, value] of Object.entries(copy)) {
    const other = table[key];
    if (typeof value === "function") {
      for (const args of SAMPLES.filter((sample) => sample.length === value.length)) {
        expect((other as (...a: unknown[]) => unknown)(...args), key).toEqual(value(...args));
      }
    } else if (typeof value === "object" && value !== null) {
      sameWords(value as Record<string, unknown>, other as Record<string, unknown>);
    } else {
      expect(other, key).toBe(value);
    }
  }
}

describe("the campaign layer's English words", () => {
  it("say what the carry-over keys of the words table say", () => sameWords(ENGLISH_CARRY, carryTable(TABLES.en as Words)));
  it("say what the Spend XP keys of the words table say", () => sameWords(ENGLISH_XP, xpSay(TABLES.en as Words)));
});
