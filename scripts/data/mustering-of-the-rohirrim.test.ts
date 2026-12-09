// Rules: alep.vast (data/rules/entries.json).
// The side B of the three Mustering side quests that turn into an objective: the build keeps the title, type, traits and stats an override read from the card pictures
// (docs/scenarios/oaths-of-the-rohirrim/mustering-of-the-rohirrim.md, Data).
import { describe, expect, it } from "vitest";

import { loadCards } from "./load-cards.ts";

const byCode = new Map(loadCards().map((card) => [card.code, card]));

describe("Mustering of the Rohirrim, flipped sides", () => {
  it("Host of Rohan is an Objective Ally with its printed stats", () => {
    expect(byCode.get("305165")?.back).toMatchObject({ name: "Host of Rohan", typeName: "Objective Ally", traits: ["Rohan"], isUnique: false, willpower: 3, attack: 4, defense: 3, health: 5 });
  });

  it("Folcwine is a unique Mount objective", () => {
    expect(byCode.get("305166")?.back).toMatchObject({ name: "Folcwine", typeName: "Objective", traits: ["Mount"], isUnique: true });
  });

  it("Devoted Determination is a Condition objective", () => {
    expect(byCode.get("305167")?.back).toMatchObject({ name: "Devoted Determination", typeName: "Objective", traits: ["Condition"], isUnique: false });
  });
});
