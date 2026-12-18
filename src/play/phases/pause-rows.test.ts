// The Pauses panel's rows (pause-rows.ts): every window once, in round order, under its phase, with the two locked steps.
import { describe, expect, it } from "vitest";

import { STOP_POINTS } from "../../ui/table-settings.ts";
import { COMMIT_STEP, PAUSE_ROWS, PLAN_STEP, pauseWord, stepSaid } from "./pause-rows.ts";

const steps = PAUSE_ROWS.flatMap((row) => row.steps);

describe("pause rows", () => {
  it("lists the windows once each, in the order STOP_POINTS keeps, with planning and the commit locked", () => {
    expect(steps.filter((step) => !step.locked).map((step) => step.id)).toEqual([...STOP_POINTS]);
    expect(steps.filter((step) => step.locked).map((step) => step.id)).toEqual([PLAN_STEP, COMMIT_STEP]);
  });

  it("has the seven phases in round order, none longer than six steps", () => {
    expect(PAUSE_ROWS.map((row) => row.phase)).toEqual(["Resource", "Planning", "Quest", "Travel", "Encounter", "Combat", "Refresh"]);
    expect(Math.max(...PAUSE_ROWS.map((row) => row.steps.length))).toBe(6);
  });

  it("gives every step a title from the rail and a one-word label, unique in its phase", () => {
    for (const row of PAUSE_ROWS) {
      expect(new Set(row.steps.map((step) => step.short)).size).toBe(row.steps.length);
      for (const step of row.steps) {
        expect(step.title).not.toBe(step.id);
        expect(step.short).toMatch(/^[A-Z][a-z]+$/);
      }
    }
  });

  it("says the phase, the label and the title, so the two Before damage steps differ", () => {
    const combat = PAUSE_ROWS.find((row) => row.phase === "Combat")!;
    const said = combat.steps.map((step) => stepSaid(combat, step));
    expect(new Set(said).size).toBe(said.length);
    expect(said[3]).toBe("Combat, Damage. Before damage");
    const planning = PAUSE_ROWS.find((row) => row.phase === "Planning")!;
    expect(stepSaid(planning, planning.steps[0]!)).toBe("Planning. Planning. The table always asks here");
  });

  it("names a pause in a few words, with its phase where the label alone is not clear", () => {
    expect(pauseWord("shadow")).toBe("Shadow");
    expect(pauseWord("3.3")).toBe("Resolve");
    expect(pauseWord("6.2")).toBe("Combat start");
    expect(pauseWord("7.4")).toBe("Refresh end");
    // The end of one enemy's attack is not the end of the combat phase.
    expect(pauseWord("end")).toBe("Attack end");
    expect(pauseWord(null)).toBe("Planning");
    expect(new Set(STOP_POINTS.map((point) => pauseWord(point))).size).toBe(STOP_POINTS.length);
  });
});
