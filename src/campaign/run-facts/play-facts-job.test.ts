// Rules: rr.step-3-4, rr.step-6-8-3 (data/rules/entries.json). The sliced replay that gives a finished game's play facts (play-facts-job.ts): the same facts however it is cut, none for a
// game the reducer now refuses or one that was rebased, and the game's own states untouched.
import { describe, expect, it } from "vitest";

import { tableFromLayout } from "../../../test/harness/layout.ts";
import { idsOf } from "../../../test/harness/scene-kit.ts";
import type { PlayerIntent } from "../../rules/engine/reduce.ts";
import { factsJob, factsJobOf } from "./play-facts-job.ts";

const PATROL = "01097";

// A combat phase: the hero pair attacks East Bight Patrol (destroying it), then the attack window is declined.
function game() {
  const made = tableFromLayout("passage-through-mirkwood", { phase: "PlayerAttacks", engaged: [PATROL] }, { extra: [PATROL] });
  const enemyId = idsOf(made.state, PATROL)[0] ?? "";
  const intents: PlayerIntent[] = [{ type: "DeclareAttackers", enemyId, attackerIds: [made.hero, made.hero2] }, { type: "DeclineAttack" }];
  return { made, intents };
}

describe("the play facts' replay", () => {
  it("gives the facts of the intents played, only once the replay is over", () => {
    const { made, intents } = game();
    const job = factsJob(made.state, intents, made.ctx);
    expect(job.facts()).toBeNull();
    expect(job.advance(Infinity)).toBe(true);
    expect(job.facts()).toMatchObject({ destroyed: 1, byAttack: 1, byTrait: { Goblin: 1, Orc: 1 }, mostAttackers: 2, biggestAttack: 4 });
  });

  it("gives the same facts however it is cut into slices", () => {
    const { made, intents } = game();
    const whole = factsJob(made.state, intents, made.ctx);
    whole.advance(Infinity);
    // A budget the clock never lets pass runs one intent a slice.
    const cut = factsJob(made.state, intents, made.ctx);
    let slices = 0;
    while (!cut.advance(0, () => 0)) slices += 1;
    expect(slices).toBe(intents.length - 1);
    expect(cut.facts()).toEqual(whole.facts());
    // A budget that does not run out plays everything in the first slice.
    const roomy = factsJob(made.state, intents, made.ctx);
    expect(roomy.advance(1000, () => 0)).toBe(true);
    expect(roomy.facts()).toEqual(whole.facts());
  });

  it("changes no state of the game it reads", () => {
    const { made, intents } = game();
    const before = JSON.stringify(made.state);
    factsJob(made.state, intents, made.ctx).advance(Infinity);
    expect(JSON.stringify(made.state)).toBe(before);
  });

  it("gives no facts for a game whose intent the reducer refuses", () => {
    const { made, intents } = game();
    const job = factsJob(made.state, [...intents, { type: "Keep" }], made.ctx);
    expect(job.advance(Infinity)).toBe(true);
    expect(job.facts()).toBeNull();
  });

  it("gives the facts of a game with no intents as nothing", () => {
    const { made } = game();
    const job = factsJob(made.state, [], made.ctx);
    expect(job.advance(5)).toBe(true);
    expect(job.facts()).toMatchObject({ destroyed: 0, heroesLeft: [] });
  });

  it("has no job for a game rebased onto a checkpoint, whose earlier moves are not in it, or one with no opening", () => {
    const { made, intents } = game();
    expect(factsJobOf({ intents, seed: 1, from: { stateVersion: 1, state: {} as never } }, () => { throw new Error("not read"); }, made.ctx)).toBeNull();
    expect(factsJobOf({ intents, seed: 1 }, null, made.ctx)).toBeNull();
  });
});
