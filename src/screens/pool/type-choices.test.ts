// The type chips over the pool (filter-sheet.tsx typeChoices).
import { describe, expect, it } from "vitest";

import { sideRefusedNote, typeChoices } from "./filter";

describe("typeChoices", () => {
  it("writes each type name as a sentence, in the game's order", () => {
    const rows = [{ typeCode: "player-side-quest", typeName: "Player Side Quest" }, { typeCode: "player-objective", typeName: "Player Objective" }, { typeCode: "hero", typeName: "Hero" }];
    expect(typeChoices(rows).map((choice) => choice.name)).toEqual(["Hero", "Player objective", "Player side quest"]);
  });

  it("says a hero, contract or player objective is not a side deck card, only while adding to the side deck", () => {
    expect(sideRefusedNote(true, "player-objective")).toBe("Not a side deck card");
    expect(sideRefusedNote(true, "hero")).toBe("Not a side deck card");
    expect(sideRefusedNote(true, "ally")).toBeNull();
    expect(sideRefusedNote(false, "hero")).toBeNull();
  });
});
