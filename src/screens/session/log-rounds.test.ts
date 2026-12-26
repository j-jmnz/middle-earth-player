// Rules: rr.step-7-3, rr.step-7-4 (data/rules/entries.json). The rounds the Log shows of real saved games (src/play/store/log/rounds.ts): what an effect does at the end of a round, after the
// refresh's threat too, is a line of the round it ends, and what the next round asks before its Resource phase collects is that round's. The phases the engine noted for its steps
// (src/rules/engine/step-notes.ts) come in the order of the round, with the player's own moves among them.
import { describe, expect, it } from "vitest";

import { CATALOG_VERSION } from "../../catalog/version.ts";
import { worldFor, worldForStandalone } from "../../../test/harness/fixture-world.ts";
import { fixtureKindOf, fixtureSave, fixtureStandalone } from "../../campaign/fixtures.ts";
import type { FixtureName } from "../../campaign/fixtures/registry.ts";
import type { ReplayObserver } from "../../campaign/replay.ts";
import { contextOf, resume } from "../../campaign/session.ts";
import { resumeStandalone } from "../../campaign/standalone.ts";
import { foldRounds, NO_ROUNDS } from "../../play/store/log/rounds.ts";
import type { ScenarioState } from "../../play/store/store.ts";

const PHASES = ["Beginning of round", "Resource", "Planning", "Quest", "Travel", "Encounter", "Combat", "Refresh", "End of round"] as const;

// The rounds after the fixture's first `at` intents (all of them without it), and the table they leave.
function roundsAt(name: FixtureName, at?: number) {
  const campaign = fixtureKindOf(name) !== "standalone";
  const world = campaign ? worldFor(name) : worldForStandalone(name);
  const ctx = contextOf(world);
  let kept = NO_ROUNDS;
  let game: ScenarioState | null = null;
  const fold: ReplayObserver = (before, after, steps, intent) => {
    kept = foldRounds(kept, before, after, steps, ctx, intent);
    game = after;
  };
  const resumed = campaign ? resume(fixtureSave(name, "g", CATALOG_VERSION, at), world, fold) : resumeStandalone(fixtureStandalone(name, "g", CATALOG_VERSION, at), world, fold);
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

describe("what the engine notes beside its steps", () => {
  it("kingsquest-lost: the dial Favor of the Valar set to 45 is told, and the raises after it count from there", () => {
    const { roundNotes, earlier, game } = roundsAt("kingsquest-lost");
    const sets = [...earlier.flatMap((log) => log.notes?.sets ?? []), ...(roundNotes?.sets ?? [])];
    expect(sets).toMatchObject([{ seat: 1, now: 45, phase: "Quest" }]);
    expect(game.seats[1]?.threat).toBeGreaterThanOrEqual(45);
  });

  it("raid-lost: what the end of a round burns stays in the End of round, before the next one begins", () => {
    const { earlier } = roundsAt("raid-lost");
    for (const log of earlier.filter(({ round }) => round > 0)) {
      const phases = log.notes?.places.map((place) => place.phase) ?? [];
      expect(phases.lastIndexOf("Beginning of round")).toBeLessThan(phases.indexOf("Resource"));
    }
  });

  it("fields-lost: the end of the Planning phase is Planning's, though the round skips the Quest phase", () => {
    const { earlier } = roundsAt("fields-lost");
    const first = earlier.find(({ round }) => round === 1);
    const at = first?.steps.findIndex((step) => "cause" in step && step.cause != null && "effect" in step.cause && step.cause.effect.startsWith("145073")) ?? -1;
    expect(at).toBeGreaterThanOrEqual(0);
    expect(first?.notes?.places[at]?.phase).toBe("Planning");
  });
});
