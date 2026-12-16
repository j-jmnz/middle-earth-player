// The choices of Play again (docs/architecture.md, After the game): the next scenario only when the app plays it, the same scenario always, the harder difficulty not at the hardest or where the scenario has no Nightmare deck.
import { describe, expect, it } from "vitest";

import { againChoices, againChoicesOf, harderThan } from "./choices";

const BOX = ["one", "two", "three"] as const;
const facts = { box: BOX, playable: () => true, nightmare: () => true };

describe("againChoices", () => {
  it("offers the next scenario, the same one and the harder one in that order", () => {
    expect(againChoices({ ...facts, scenarioId: "one", difficulty: "Normal" })).toEqual([
      { id: "next", scenarioId: "two", difficulty: "Normal" },
      { id: "same", scenarioId: "one", difficulty: "Normal" },
      { id: "harder", scenarioId: "one", difficulty: "Nightmare" },
    ]);
  });

  it("draws no next scenario at the end of the box, for a scenario no box lists, or when the app cannot play it", () => {
    expect(againChoices({ ...facts, scenarioId: "three", difficulty: "Easy" }).map((choice) => choice.id)).toEqual(["same", "harder"]);
    expect(againChoices({ ...facts, box: null, scenarioId: "one", difficulty: "Easy" }).map((choice) => choice.id)).toEqual(["same", "harder"]);
    expect(againChoices({ ...facts, playable: (id) => id !== "two", scenarioId: "one", difficulty: "Easy" }).map((choice) => choice.id)).toEqual(["same", "harder"]);
  });

  it("draws no harder choice at the hardest or where the scenario has no Nightmare deck", () => {
    expect(againChoices({ ...facts, scenarioId: "one", difficulty: "Nightmare" }).map((choice) => choice.id)).toEqual(["next", "same"]);
    expect(againChoices({ ...facts, nightmare: () => false, scenarioId: "one", difficulty: "Normal" }).map((choice) => choice.id)).toEqual(["next", "same"]);
    expect(harderThan("Easy", false)).toBe("Normal");
    expect(harderThan("Normal", false)).toBeNull();
  });

  it("opens the next scenario on Normal when it has no Nightmare deck the app plays", () => {
    const choices = againChoices({ ...facts, nightmare: (id) => id === "one", scenarioId: "one", difficulty: "Nightmare" });
    expect(choices[0]).toEqual({ id: "next", scenarioId: "two", difficulty: "Normal" });
  });
});

describe("againChoicesOf", () => {
  it("reads the box and the playable list of the app: the next scenario of the Revised Core Set", () => {
    const choices = againChoicesOf("passage-through-mirkwood", "Normal");
    expect(choices[0]).toEqual({ id: "next", scenarioId: "journey-along-the-anduin", difficulty: "Normal" });
    expect(choices.map((choice) => choice.id)).toEqual(["next", "same", "harder"]);
  });

  it("offers no next scenario after the box's last", () => {
    expect(againChoicesOf("escape-from-dol-guldur", "Normal").map((choice) => choice.id)).toEqual(["same", "harder"]);
  });
});
