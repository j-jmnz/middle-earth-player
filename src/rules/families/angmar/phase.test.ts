// Rules: rr.step-3-3 (data/rules/entries.json); ledger line 310110:A:1. "End the current phase" closes the window it is used in, the action windows after a step among them.
import { describe, expect, it } from "vitest";

import { idleScenario } from "../../core/test-fixture.ts";
import type { ScenarioState } from "../../core/state.ts";
import { closePhaseWindow, endPhase } from "./phase.ts";

describe("closePhaseWindow", () => {
  const ended = (more: Partial<ScenarioState>): ScenarioState => endPhase({ ...idleScenario(1), phase: "Encounter", ...more }, { seat: 0, sourceId: null });

  it("closes a pass, an action and a travel window once the phase has ended", () => {
    for (const kind of ["pass", "frameAction", "travel"] as const) expect([kind, closePhaseWindow(ended({ window: { kind } as ScenarioState["window"] })).window]).toEqual([kind, null]);
  });

  it("leaves the window of a phase that goes on, and one inside a player's attack", () => {
    const window: ScenarioState["window"] = { kind: "frameAction" };
    expect(closePhaseWindow({ ...idleScenario(1), window }).window).toBe(window);
    expect(closePhaseWindow(ended({ window, pendingStrike: { enemyId: "e", attackerIds: [] } as unknown as ScenarioState["pendingStrike"] })).window).toBe(window);
  });
});
