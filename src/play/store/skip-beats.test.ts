// Rules: rr.framework-steps (data/rules/entries.json). The banner tells a phase a card skipped (skip-beats.ts; issue #402), on Breaking of the
// Fellowship (test/scenarios/breaking-of-the-fellowship/scene.ts): stage 2A skips the travel phase (142062:A:1), and the move that ends the quest
// phase goes on to the encounter phase with no word of travel unless the banner says it.
import { beforeAll, describe, expect, it } from "vitest";

import type { EngineStep } from "../../rules/core/intents.ts";
import type { Modifier, ScenarioState } from "../../rules/core/state.ts";
import { expectOk } from "../../rules/core/test-fixture.ts";
import { settle } from "../../rules/engine/machine.ts";
import { reduce } from "../../rules/engine/reduce.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";
import { runInstruction } from "../../rules/interpret/interpret.ts";
import { DIVIDED, loadBreakingWorld, makeBreaking, type BreakingWorld } from "../../../test/scenarios/breaking-of-the-fellowship/scene.ts";

import { momentOf } from "./outcome.ts";
import { skippedBy, skipWords } from "./skip-beats.ts";

let world: BreakingWorld;

beforeAll(async () => {
  world = await loadBreakingWorld();
});

// Stage 1B filled by questing (stage 2A's When Revealed resolves), then Pass until the quest phase ends: the move that leaves it, and its two states.
function leaveQuestAtDivided() {
  const table = makeBreaking(world, { stage: 1, progress: 0 });
  const start = table.state;
  const steps: EngineStep[] = [];
  const placed = runInstruction({ ...table.state, window: null }, { verb: "ProgressQuest", amount: 30 }, { seat: 0, sourceId: table.state.questStage }, table.ctx, steps);
  let before: ScenarioState = settle(syncConstants(placed, table.ctx), table.ctx, steps);
  for (let guard = 0; guard < 12; guard += 1) {
    const result = expectOk(reduce(before, { type: "Pass" }, table.ctx));
    if (result.state.phase !== "Quest") return { table, start, before, after: result.state, steps: result.steps };
    before = result.state;
  }
  throw new Error("The quest phase did not end");
}

describe("a phase a card skipped, on the banner", () => {
  it("tells the travel phase stage 2A skipped, naming the stage, on the move that leaves the quest phase", () => {
    const { before, after, steps } = leaveQuestAtDivided();
    expect(before.cards[before.questStage ?? ""]?.code).toBe(DIVIDED);
    expect(after.phase).not.toBe("Travel");
    const skipped = skippedBy(before, after);
    expect(skipped.map((one) => one.phase)).toEqual(["Travel"]);
    const names = (id: string) => (id === before.questStage ? "The Company Divided" : id);
    expect(skipWords(skipped[0]!, names)).toEqual({ title: "Travel phase skipped", line: "The Company Divided skips it this round" });
    const told = momentOf(before, after, steps, { card: names });
    const lines = [told?.title, ...(told?.lines ?? []).map((line) => line.text)];
    expect(lines).toContain("The Company Divided skips it this round");
  });

  it("tells the skip when the same move reveals stage 2A and passes the travel phase, and not the encounter skip of stage 1B, which the move takes away", () => {
    const { start, after } = leaveQuestAtDivided();
    expect(start.modifiers.some((modifier) => modifier.stat === "skipTravel")).toBe(false);
    expect(skippedBy(start, after).map((one) => one.phase)).toEqual(["Travel"]);
  });

  it("tells nothing for a move that stays in its phase or goes back", () => {
    const { before, after } = leaveQuestAtDivided();
    expect(skippedBy(before, before)).toEqual([]);
    expect(skippedBy(after, before)).toEqual([]);
  });

  it("reads the next round's phases with that round's flags", () => {
    const { before } = leaveQuestAtDivided();
    const skipPlanning: Modifier = { instanceId: "table", sourceId: "table", stat: "skipPlanning", amount: 1, until: "endOfRound" };
    // From the refresh phase into the next round's quest phase: the old round's travel skip says nothing of the new round.
    const refresh = { ...before, phase: "Refresh" as const };
    const quest = { ...before, phase: "Quest" as const, round: before.round + 1, modifiers: [] };
    expect(skippedBy(refresh, quest)).toEqual([]);
    // A planning skip in force in the new round is told, from the state after the move.
    expect(skippedBy(refresh, { ...quest, modifiers: [skipPlanning] }).map((one) => one.phase)).toEqual(["Planning"]);
    expect(skipWords(skippedBy(refresh, { ...quest, modifiers: [skipPlanning] })[0]!, (id) => id).line).toBe("A card effect skips it this round");
  });
});
