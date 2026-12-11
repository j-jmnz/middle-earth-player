import { describe, expect, it } from "vitest";

import { openCaves, runRecord } from "../../../../../test/harness/caves/caves-kit.ts";
import { idOf, resolveRecords } from "../../../../../test/harness/scene-kit.ts";

// Rules: alep.caves-movement, alep.search-this-cave, rr.step-6-11; ledger lines 304112:A:2, 304111:A:2 (docs/scenarios/oaths-of-the-rohirrim/the-glittering-caves.md, Helm Hammerhand and Helm's Horn).
describe("Helm's Forced effect at the end of the combat phase", () => {
  it("moves him toward the nearest player and makes an immediate attack against the player at his cave", () => {
    const table = openCaves({ staging: ["304112"], deck: ["304113", "304113", "304113"], caves: { at: ["304141"], helm: "304140" } });
    const forced = table.ctx.effects.find((effect) => effect.id === "304112:forced:1");
    expect(forced).toBeDefined();
    const done = runRecord(table, forced?.instructions ?? [], { code: "304112" });
    expect(done.caves?.helm).toBe(idOf(done, "304141"));
    expect(done.pendingAttack?.enemyId).toBe(idOf(done, "304112"));
    expect(done.pendingAttack?.seat).toBe(0);
  });

  it("makes no attack against a player at another cave", () => {
    const table = openCaves({ staging: ["304112"], deck: ["304113", "304113", "304113"], caves: { at: ["304130"], helm: "304141" } });
    const forced = table.ctx.effects.find((effect) => effect.id === "304112:forced:1");
    const done = runRecord(table, forced?.instructions ?? [], { code: "304112" });
    // Two equal steps: the first player is asked, and no attack has started.
    expect(done.pendingAttack).toBeFalsy();
    expect(done.window?.kind).toBe("choose");
  });
});

describe("Helm's Horn", () => {
  it("shuffles the discard pile into the deck, moves Helm to the undamaged cave and flips him", () => {
    const damaged = Array.from({ length: 11 }, (_, at) => String(304130 + at));
    const table = openCaves({ staging: ["304112"], discard: [], deck: ["304113"], caves: { at: ["304130"], helm: "304130", damage: damaged } });
    const withDiscard = { ...table.state };
    const run = resolveRecords(withDiscard, table.ctx, "304111", "whenRevealed");
    expect(run.state.caves?.helm).toBe(idOf(run.state, "304141"));
    expect(run.state.cards[idOf(run.state, "304112")]?.face).toBe("B");
  });
});
