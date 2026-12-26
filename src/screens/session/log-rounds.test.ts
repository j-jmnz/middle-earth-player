// Rules: rr.step-7-3, rr.step-7-4 (data/rules/entries.json). The rounds the Log shows of real saved games (src/play/store/rounds.ts): what an effect does at the end of a round, after the
// refresh's threat too, is a line of the round it ends, and what the next round asks before its Resource phase collects is that round's. The phases the engine noted for its steps
// (src/rules/engine/step-notes.ts) come in the order of the round, with the player's own moves among them.
import { describe, expect, it } from "vitest";

import { CATALOG_VERSION } from "../../catalog/version.ts";
import { worldForStandalone } from "../../../test/harness/fixture-world.ts";
import { fixtureStandalone } from "../../campaign/fixtures.ts";
import type { FixtureName } from "../../campaign/fixtures/registry.ts";
import { contextOf } from "../../campaign/session.ts";
import { resumeStandalone } from "../../campaign/standalone.ts";
import { foldRounds, NO_ROUNDS } from "../../play/store/rounds.ts";
import type { ScenarioState } from "../../play/store/store.ts";

const PHASES = ["Beginning of round", "Resource", "Planning", "Quest", "Travel", "Encounter", "Combat", "Refresh", "End of round"] as const;

// The rounds after the fixture's first `at` intents, and the table they leave.
function roundsAt(name: FixtureName, at: number) {
  const world = worldForStandalone(name);
  const ctx = contextOf(world);
  let kept = NO_ROUNDS;
  let game: ScenarioState | null = null;
  const resumed = resumeStandalone(fixtureStandalone(name, "g", CATALOG_VERSION, at), world, (before, after, steps, intent) => {
    kept = foldRounds(kept, before, after, steps, ctx, intent);
    game = after;
  });
  if (!resumed.ok || !game) throw new Error(`${name} did not replay`);
  return { ...kept, game: game as ScenarioState };
}

describe("the rounds of a saved game", () => {
  it("rohan-lost: Gandalf leaves play at the end of round 1, in a move with no refresh and no collection in it", () => {
    const { earlier, roundSteps, game } = roundsAt("rohan-lost", 74);
    expect(game.round).toBe(2);
    const last = earlier.at(-1);
    expect(last?.round).toBe(1);
    const gone = last?.steps.findLast((step) => step.kind === "destroy");
    expect(gone && gone.kind === "destroy" ? game.cards[gone.targetId]?.code : null).toBe("01073");
    // The Forced effect of the beginning of round 2 is round 2's.
    expect(roundSteps.map((step) => step.kind)).toEqual(["push"]);
  });

  it("erebor-lost: the damage and the progress of an effect at the end of round 1 are round 1's", () => {
    const { earlier, roundSteps } = roundsAt("erebor-lost", 55);
    const made = earlier.at(-1)?.steps.slice(-5).filter((step) => step.kind === "damage" || step.kind === "progress");
    expect(earlier.at(-1)?.round).toBe(1);
    expect(made).toMatchObject([{ cause: { effect: "502006:forced:1" } }, { cause: { effect: "502006:forced:1" } }]);
    expect(roundSteps.every((step) => step.kind === "push")).toBe(true);
  });

  it("erebor-lost: round 1 runs through its phases once, and holds the moves of both players", () => {
    const { earlier } = roundsAt("erebor-lost", 55);
    const notes = earlier.at(-1)?.notes;
    expect(notes?.places).toHaveLength(earlier.at(-1)?.steps.length ?? -1);
    const phases = [...new Set(notes?.places.map((place) => place.phase))];
    expect(phases).toEqual(PHASES.filter((phase) => phases.includes(phase)));
    expect(phases).toEqual(expect.arrayContaining(["Resource", "Quest", "Combat", "Refresh", "End of round"]));
    // Once left, a phase does not come back.
    const runs = notes?.places.filter((place, at, all) => at === 0 || all[at - 1]?.phase !== place.phase).map((place) => place.phase);
    expect(runs).toEqual(phases);
    expect(new Set(notes?.moves.map((move) => move.seat))).toEqual(new Set([0, 1]));
    expect(notes?.moves.some((move) => move.intent.type === "PlayCard" && move.inHand)).toBe(true);
  });
});
