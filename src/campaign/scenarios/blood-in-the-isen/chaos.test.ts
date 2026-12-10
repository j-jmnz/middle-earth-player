// Rules: rr.forced, rr.engaged, rr.limits, rr.first-player (data/rules/entries.json); ledger lines 306206:A:1, 306199:A:2 (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md, Grimrede, West Bank and the enemies; alep.faq-306194).
import { describe, expect, it } from "vitest";

import { answer, attack, endPhase, endRound, type Act } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { idOf, type Layout } from "../../../../test/harness/scene-kit.ts";
import { ISEN } from "../../../../test/scenarios/blood-in-the-isen/moments.ts";
import type { Effect } from "../../../catalog/boundary.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";

// Chaos and Confusion in the staging area, played with the records of the scenario: Spurned Hillman engages at the engagement check, and of its own Forced effect and the one A History of Strife gives it, one is done twice (the one the first player has resolve first); the limit of once for each enemy in each phase, and its reset with the next phase.
// `lenient` skips an answer nobody asks for: the run of a `lineSpec` without the records of its line, where the expectation says what is missing (test/harness/card-spec-play.ts).
const played = (layout: Layout, act: Act | readonly Act[], effects: readonly Effect[], line: string) => playedLayout(ISEN, layout, act, effects, !effects.some((effect) => effect.lines.includes(line)));
const resourcesOf = (state: ScenarioState, ...codes: string[]): number[] => codes.map((code) => state.cards[idOf(state, code)]?.resources ?? 0);
// The cards whose Forced effects were pushed, in order (the steps of a run name the card of each frame).
const forcedOrder = (done: ReturnType<typeof playedLayout>): string[] => done.run.steps.flatMap((step) => (step.kind === "push" && step.frame === "forced" && step.cardId ? [done.run.state.cards[step.cardId]?.code ?? ""] : []));
const ENCOUNTER = { stage: "306207", side: "A", phase: "Encounter", heroResources: 3 } as const satisfies Layout;

describe("306206:A:1 Chaos and Confusion repeats the Forced effects of an engagement a second time, once for each enemy in each phase", () => {
  const hillman = (first: string, effects: readonly Effect[], chaos = true) => played({ ...ENCOUNTER, staging: ["306199", "300038", ...(chaos ? ["306206"] : [])] }, [endPhase, answer(first)], effects, "306206:A:1");

  lineSpec("306206:A:1", "Spurned Hillman engages at the check with two Forced effects (his own, threat +1, and the one of A History of Strife, a resource discarded): the limit of once for each enemy in each phase repeats one, the one the first player has resolve first (History)", (effects) => {
    const done = hillman("300038", effects);
    const { state } = done.run;
    expect(state.seats[0]?.threat, "his own: once").toBe(29);
    expect(resourcesOf(state, "dh1", "dh2").reduce((sum, count) => sum + count, 0), "History twice: 2 of 6 discarded").toBe(4);
    expect(forcedOrder(done).filter((code) => code === "300038" || code === "306199")).toEqual(["300038", "300038", "306199"]);
  });

  lineSpec("306206:A:1", "the first player chooses which is repeated: Spurned Hillman first gives his own Forced twice (threat +2) and History once", (effects) => {
    const done = hillman("306199", effects);
    expect(done.run.state.seats[0]?.threat).toBe(30);
    expect(resourcesOf(done.run.state, "dh1", "dh2").reduce((sum, count) => sum + count, 0), "History once: 1 of 6 discarded").toBe(5);
    expect(forcedOrder(done).filter((code) => code === "300038" || code === "306199")).toEqual(["306199", "306199", "300038"]);
  });

  // A false case: while Chaos and Confusion is not in the staging area each Forced effect is done once, with or without the records.
  it("306206:A:1 without Chaos and Confusion in the staging area each Forced effect of the engagement is done once", () => {
    const done = playedLayout(ISEN, { ...ENCOUNTER, staging: ["306199", "300038"] }, [endPhase]);
    expect(done.run.state.seats[0]?.threat).toBe(29);
    expect(resourcesOf(done.run.state, "dh1", "dh2").reduce((sum, count) => sum + count, 0)).toBe(5);
  });

  lineSpec("306206:A:1", "limit once for each enemy in each phase, reset with the phase: Grimrede's first engagement of the combat phase is repeated (2 resources of the next player), his move back is not, and the engagement of the next round is again", (effects) => {
    const layout: Layout = { stage: "306208", side: "B", seats: 2, engaged: [{ code: "306194", seat: 0 }], staging: ["300038", "306206"], deck: ["f0", "f0", "f0", "f0", "f0"], heroResources: 5 };
    const combat = played(layout, [attack("306194", { shadow: "306196", undefended: true }), answer("dh2")], effects, "306206:A:1");
    expect(resourcesOf(combat.run.state, "dh3"), "the next player: History twice").toEqual([3]);
    expect(resourcesOf(combat.run.state, "dh2"), "the first player: once, the limit is spent").toEqual([4]);
    // The round ends: the first player token passes and he engages the new first player in another phase; the resource phase gives dh3 1 resource.
    const round = played(layout, [attack("306194", { shadow: "306196", undefended: true }), answer("dh2"), endRound], effects, "306206:A:1");
    expect(resourcesOf(round.run.state, "dh3"), "History twice again").toEqual([2]);
  });
});
