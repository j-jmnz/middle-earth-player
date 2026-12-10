// Rules: rr.engaged, rr.forced, rr.shadow-effects, rr.engagement-check, rr.optional-engagement, rr.modifiers, rr.first-player (data/rules/entries.json); ledger lines 306208:B:1, 306207:B:1, 306196:A:2, 306206:A:1 (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md, Grimrede, West Bank and the enemies; alep.faq-306194).
import { describe, expect, it } from "vitest";

import { answer, attack, endRound, quest, type Act } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { idOf, type Layout } from "../../../../test/harness/scene-kit.ts";
import { engagedSeats, engagedWith, ISEN } from "../../../../test/scenarios/blood-in-the-isen/moments.ts";
import type { Effect } from "../../../catalog/boundary.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";

// Grimrede in stage 2B, played with the records of the scenario: how he comes to the first player, what an engagement of his does to the Forced effects that hear it (A History of Strife, Chaos and Confusion), the Rohan Renegade shadow, and the engagement costs.
// `lenient` skips an answer nobody asks for: the run of a `lineSpec` without the records of its line, where the expectation says what is missing (test/harness/card-spec-play.ts).
const played = (layout: Layout, act: Act | readonly Act[], effects: readonly Effect[], line: string) => playedLayout(ISEN, layout, act, effects, !effects.some((effect) => effect.lines.includes(line)));
const resourcesOf = (state: ScenarioState, ...codes: string[]): number[] => codes.map((code) => state.cards[idOf(state, code)]?.resources ?? 0);
const STAGE_2B = { stage: "306208", side: "B" } as const satisfies Layout;

describe("Grimrede engages the first player", () => {
  lineSpec("306208:B:1", "stage 2B is revealed with Grimrede in the staging area: he engages the first player, and A History of Strife hears it (a hero discards 1 of its 2 resources)", (effects) => {
    // West Bank is explored on the last quest of stage 1B: the stage has 0 quest points, so it advances at once and stage 2B shows.
    const done = played({ stage: "306207", side: "B", staging: ["306194", "300038"], active: { code: "306195", progress: 3 }, heroResources: 1 }, [quest("success")], effects, "306208:B:1");
    const { state } = done.run;
    expect(state.cards[state.questStage ?? ""]?.code).toBe("306208");
    expect(engagedWith(state, "306194")).toBe(0);
    expect(engagedSeats(state, done.run.steps, "306194")).toEqual([0]);
    expect(resourcesOf(state, "dh1", "dh2")).toContain(0);
  });

  lineSpec("306208:B:1", "the first player token passes at the end of the round: he moves to the new first player, an engagement that Forced effects hear", (effects) => {
    const done = played({ ...STAGE_2B, seats: 2, phase: "Combat", engaged: [{ code: "306194", seat: 0 }], staging: ["300038"], deck: ["f0", "f0", "f0", "f0"], heroResources: 1 }, [endRound], effects, "306208:B:1");
    const { state } = done.run;
    expect(state.firstPlayer).toBe(1);
    expect(engagedWith(state, "306194")).toBe(1);
    expect(engagedSeats(state, done.run.steps, "306194")).toEqual([1]);
    // The new first player's hero had 1 resource, gained 1 in the resource phase and discarded 1 for History of Strife.
    expect(resourcesOf(state, "dh3")).toEqual([1]);
  });

  // A false case: with the records or without them nothing is engaged, so it is a plain test.
  it("306208:B:1 already engaged with the first player he engages no one: no engagement, no Forced effect (one player, a whole round)", () => {
    const done = playedLayout(ISEN, { ...STAGE_2B, phase: "Combat", engaged: [{ code: "306194", seat: 0 }], staging: ["300038"], deck: ["f0", "f0", "f0", "f0"], heroResources: 1 }, [endRound]);
    expect(engagedSeats(done.run.state, done.run.steps, "306194")).toEqual([]);
    expect(resourcesOf(done.run.state, "dh2")).toEqual([2]);
  });
});

describe("the Rohan Renegade shadow on Grimrede", () => {
  // The first player's History of Strife discard is dh2's (the second hero offered).
  const renegade = (seats: 1 | 2, effects: readonly Effect[], line: string) => played({ ...STAGE_2B, seats, engaged: [{ code: "306194", seat: 0 }], staging: ["300038"], deck: ["f0", "f0", "f0", "f0"], heroResources: 1 }, [attack("306194", { shadow: "306196", undefended: true }), answer("dh2")], effects, line);

  lineSpec("306196:A:2", "with 2 players he engages the next player, the constant moves him back, and the immediate attack is against the first player", (effects) => {
    const { state, steps } = renegade(2, effects, "306196:A:2").run;
    expect(engagedSeats(state, steps, "306194")).toEqual([1, 0]);
    expect(engagedWith(state, "306194")).toBe(0);
    // The attack of the shadow and the immediate one are both against the first player.
    expect(steps.filter((step) => step.kind === "attack").map((step) => (step.kind === "attack" ? step.seat : -1))).toEqual([0, 0]);
  });

  lineSpec("306208:B:1", "both engagements are heard: the next player and the first player each discard a resource for A History of Strife", (effects) => {
    const { state } = renegade(2, effects, "306208:B:1").run;
    expect(resourcesOf(state, "dh3"), "the next player").toEqual([0]);
    expect(resourcesOf(state, "dh2"), "the first player").toEqual([0]);
  });

  // A false case: with one player the shadow does nothing with or without its records, so it is a plain test.
  it("306196:A:2 with one player there is no next player: he does not move and no second attack follows", () => {
    const { state, steps } = playedLayout(ISEN, { ...STAGE_2B, engaged: [{ code: "306194", seat: 0 }], staging: ["300038"], deck: ["f0", "f0", "f0", "f0"], heroResources: 1 }, [attack("306194", { shadow: "306196", undefended: true })]).run;
    expect(steps.filter((step) => step.kind === "attack")).toHaveLength(1);
    expect(engagedSeats(state, steps, "306194")).toEqual([]);
    expect(engagedWith(state, "306194")).toBe(0);
  });
});
