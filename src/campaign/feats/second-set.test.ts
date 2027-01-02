// The second set's steps (second-set.ts) are a snapshot: each is a real step of data/progression.json with playable quests, in the file's order. Later steps may join the data without moving the set.
import { describe, expect, it } from "vitest";

import { PLAYABLE_SCENARIOS } from "../playable.ts";
import { progressionPath } from "../progression/paths.ts";
import { FIRST_CYCLE_END, OPTIONAL_QUESTS, SET_STEPS, THREE_QUEST_STEPS } from "./second-set.ts";

describe("the second set", () => {
  const { steps } = progressionPath("original");

  it("lists official steps of the path in its order, each with the data's quests, all playable", () => {
    const places = SET_STEPS.map((one) => steps.findIndex((step) => step.id === one.id));
    expect(places).toEqual([...places].sort((a, b) => a - b));
    for (const [at, one] of SET_STEPS.entries()) {
      const step = steps[places[at] ?? -1];
      expect(step, one.id).toMatchObject({ scenarios: one.scenarios, optional: one.optional ?? false, saga: one.saga ?? false });
      expect(step?.origin, one.id).toBeUndefined();
      expect(one.scenarios.filter((id) => !PLAYABLE_SCENARIOS.includes(id)), one.id).toEqual([]);
    }
  });

  it("holds no quest of a Nightmare step among its optional quests, so a Nightmare step earns no Side Path", () => {
    const nightmares = progressionPath("original-nightmare").steps.filter((step) => step.nightmare === true);
    expect(nightmares.length).toBeGreaterThan(0);
    expect(nightmares.flatMap((step) => step.scenarios).filter((id) => OPTIONAL_QUESTS.has(id))).toEqual([]);
  });

  it("has the end of the first cycle and more than five steps of three quests", () => {
    expect(SET_STEPS.some((step) => step.id === FIRST_CYCLE_END)).toBe(true);
    expect(THREE_QUEST_STEPS.length).toBeGreaterThan(5);
  });
});
