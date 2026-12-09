import { describe, expect, it } from "vitest";

import { idOf, resolveRecords, tableFromLayout } from "../../../../../test/harness/scene-kit.ts";
import { syncConstants } from "../../../interpret/constants.ts";
import { playerProgressBarredOn } from "../../pelargir/progress-bar.ts";

// Rules: rr.cannot, rr.staging-area; ledger line 305175:A:1 (Orator's Hall: player card effects cannot place progress on it).
describe("noPlayerProgress", () => {
  it("bars the progress a player card's effect places on Orator's Hall, wherever it lies, and no other card's", () => {
    const made = tableFromLayout("mustering-of-the-rohirrim", { stage: "305179", staging: ["305175", "305169"] });
    const state = syncConstants(made.state, made.ctx);
    expect(playerProgressBarredOn(state, idOf(state, "305175"), true)).toBe(true);
    expect(playerProgressBarredOn(state, idOf(state, "305175"), false)).toBe(false);
    expect(playerProgressBarredOn(state, idOf(state, "305169"), true)).toBe(false);
  });
});

describe("Orator's Hall: the Planning Action", () => {
  const act = (progress: number) => {
    const made = tableFromLayout("mustering-of-the-rohirrim", { stage: "305179", phase: "Planning", staging: [{ code: "305175", progress }, { code: "305168", damage: 2 }] });
    const state = syncConstants(made.state, made.ctx);
    return resolveRecords(state, made.ctx, "305175", "action", idOf(state, "305175")).state;
  };

  it("takes 1 damage token off Massing at the Isen when the progress it places explores the location", () => {
    // The hero stand-in has Willpower 2 and the location 6 quest points.
    const done = act(4);
    expect(done.cards[idOf(done, "305168")]?.damage).toBe(1);
  });

  it("takes none off when the location is not explored by it", () => {
    const done = act(1);
    expect(done.cards[idOf(done, "305168")]?.damage).toBe(2);
    expect(done.cards[idOf(done, "305175")]?.progress).toBe(3);
  });
});
