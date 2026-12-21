// The sentence that names a table's difficulty in the three bot posts (level.ts): a table as printed says what it always said, and a house rule table adds its number and the mark.
import { describe, expect, it } from "vitest";

import { levelOf } from "./level.ts";
import { spectateMessage } from "./spectate-post.ts";
import { tableMessage } from "./table-post.ts";
import { tellOpenMessage } from "./tell-open.ts";

describe("levelOf", () => {
  it("says nothing for no difficulty and the difficulty alone for a table as printed", () => {
    expect(levelOf(null)).toBe("");
    expect(levelOf(null, 3)).toBe("");
    expect(levelOf("Normal")).toBe(" Normal difficulty.");
    expect(levelOf("Easy", undefined)).toBe(" Easy difficulty.");
  });

  it("adds the number and the house rule mark for a number from 1 to 3", () => {
    expect(levelOf("Easy", 3)).toBe(" Easy difficulty, 3 resources each (house rule).");
    expect(levelOf("Normal", 1)).toBe(" Normal difficulty, 1 resource each (house rule).");
  });

  it("leaves out a number that is not a whole number from 1 to 3, or the difficulty does not allow", () => {
    for (const bad of [0, 4, 1.5, Number.NaN, "2" as unknown as number]) expect(levelOf("Normal", bad), String(bad)).toBe(" Normal difficulty.");
    expect(levelOf("Easy", 1)).toBe(" Easy difficulty.");
    expect(levelOf("Easy", 2)).toBe(" Easy difficulty, 2 resources each (house rule).");
    expect(levelOf("Nightmare", 2)).toBe(" Nightmare difficulty.");
  });
});

describe("the three posts of a house rule table", () => {
  const table = { scenarioId: "a-journey-to-rhosgobel", difficulty: "Normal", hostName: "Aragorn", spectators: false, link: "https://ringsplayer.app/online/abc" };

  it("name the number and the mark, and a table as printed reads as it did", () => {
    expect(tableMessage("S", table).description).toBe("Aragorn waits for a second player. Normal difficulty.");
    expect(tableMessage("S", { ...table, startingResources: 2 }).description).toBe("Aragorn waits for a second player. Normal difficulty, 2 resources each (house rule).");
    expect(spectateMessage("S", { scenarioId: table.scenarioId, difficulty: "Easy", startingResources: 3, names: ["A", "B"], link: table.link }).description).toBe("A and B play. Easy difficulty, 3 resources each (house rule).");
    expect(tellOpenMessage("S", { discordId: "1", scenarioId: table.scenarioId, difficulty: "Normal", startingResources: 1, hostName: "Aragorn", link: table.link }).description).toBe("Aragorn waits for a second player. Normal difficulty, 1 resource each (house rule).");
  });
});
