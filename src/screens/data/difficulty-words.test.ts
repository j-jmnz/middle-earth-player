// The difficulty of a game as the lists say it: the word as printed, the number with the "House rule" mark for a house rule game (docs/brief.md, Core round).
import { describe, expect, it } from "vitest";

import { isHouseRule } from "../../catalog/scenario-data";
import { difficultyLine, difficultyParts, tableDifficultyParts } from "./difficulty-words";

describe("difficulty words", () => {
  it("says a game as printed with the difficulty alone", () => {
    expect(difficultyLine("Easy", undefined)).toBe("Easy");
    expect(difficultyLine("Easy", 1)).toBe("Easy");
    expect(difficultyParts("Normal", 0)).toEqual(["Normal"]);
    expect(difficultyParts("Nightmare", undefined)).toEqual(["Nightmare"]);
  });

  it("names the number of a house rule game and marks it", () => {
    expect(difficultyLine("Easy", 3)).toBe("Easy, 3 resources each");
    expect(difficultyParts("Normal", 1)).toEqual(["Normal, 1 resource each", "House rule"]);
    expect(isHouseRule("Normal", 2)).toBe(true);
    expect(isHouseRule("Normal", 0)).toBe(false);
  });

  it("says an online table's difficulty as the room named it, and adds the number and the mark only for a house rule number the difficulty allows", () => {
    expect(tableDifficultyParts("Normal", undefined)).toEqual(["Normal"]);
    expect(tableDifficultyParts("Easy", 1)).toEqual(["Easy"]);
    expect(tableDifficultyParts("Normal", 3)).toEqual(["Normal, 3 resources each", "House rule"]);
    expect(tableDifficultyParts("Nightmare", 3)).toEqual(["Nightmare"]);
    expect(tableDifficultyParts("Heroic", 2)).toEqual(["Heroic"]);
    expect(tableDifficultyParts(null, 2)).toEqual([]);
  });
});
