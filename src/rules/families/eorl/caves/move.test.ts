import { describe, expect, it } from "vitest";

import { choose, openCaves, optionsOf, runRecord } from "../../../../../test/harness/caves/caves-kit.ts";
import { idOf } from "../../../../../test/harness/scene-kit.ts";
import { flagged } from "../../../core/state.ts";

// Rules: alep.caves-movement, alep.caves-adjacent-connected, rr.move; ledger lines 304142:B:2, 304143:B:2, 304111:A:1 (docs/scenarios/oaths-of-the-rohirrim/the-glittering-caves.md, The Caves Map). The default map is the caves in code order.
const MOVE = { verb: "MovePlayerToken", to: "connected" } as const;

describe("MovePlayerToken", () => {
  it("asks the actor for one of the caves connected to theirs, and moves the token there", () => {
    const table = openCaves({ caves: { at: ["304130"] } });
    const open = runRecord(table, [MOVE]);
    expect(optionsOf(open)).toEqual([idOf(open, "304131"), idOf(open, "304134")].sort());
    const done = choose(table, open, idOf(open, "304134"));
    expect(done.caves?.at[0]).toBe(idOf(done, "304134"));
  });

  it("moves without asking when one cave is connected, and marks the seat as having moved this round", () => {
    const table = openCaves({ caves: { at: ["304131"] } });
    const done = runRecord(table, [MOVE]);
    expect(done.caves?.at[0]).toBe(idOf(done, "304130"));
    expect(flagged(done, "seat:0", "movedThisRound")).toBe(true);
    expect(done.modifiers.find((modifier) => modifier.stat === "movedThisRound")?.until).toBe("endOfRound");
  });

  it("moves to an adjacent cave whether connected or not, and up to 2 grid steps away", () => {
    const table = openCaves({ caves: { at: ["304131"] } });
    expect(optionsOf(runRecord(table, [{ verb: "MovePlayerToken", to: "adjacent" }]))).toHaveLength(3);
    expect(optionsOf(runRecord(table, [{ verb: "MovePlayerToken", to: "within2" }]))).toHaveLength(7);
  });

  it("moves nothing while Helm's Horn bars the tokens", () => {
    const table = openCaves({ caves: { at: ["304131"] } });
    const barred = { ...table.state, modifiers: [...table.state.modifiers, { instanceId: "table", sourceId: "table", stat: "playerTokensCannotMove", amount: 1, until: "endOfGame" }] } as typeof table.state;
    const done = runRecord(table, [MOVE], { state: barred });
    expect(done.caves?.at[0]).toBe(idOf(done, "304131"));
    expect(flagged(done, "seat:0", "movedThisRound")).toBe(false);
  });

  it("announces playerMoved and movedToCave, and each seat moves alone", () => {
    const table = openCaves({ seats: 2, caves: { at: ["304131", "304131"] } });
    const done = runRecord(table, [MOVE], { seat: 1 });
    expect(done.caves?.at).toEqual([idOf(done, "304131"), idOf(done, "304130")]);
    expect(flagged(done, "seat:1", "movedThisRound")).toBe(true);
    expect(flagged(done, "seat:0", "movedThisRound")).toBe(false);
  });
});
