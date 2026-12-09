import { describe, expect, it } from "vitest";

import { choose, openCaves, runRecord } from "../../../../../test/harness/caves/caves-kit.ts";
import { idOf } from "../../../../../test/harness/scene-kit.ts";
import { flagged } from "../../../core/state.ts";
import { stepsToward, sentinelBarReason } from "./helm.ts";

// Rules: alep.caves-movement, rr.move, rr.first-player, rr.next-player; ledger lines 304112:A:2, 304111:A:2, 304116:A:2 (docs/scenarios/oaths-of-the-rohirrim/the-glittering-caves.md, Helm Hammerhand and Helm's Horn). The default map is the caves in code order, Helm on Cave Opening (bottom right).
const MOVE = (to: "nearest" | "undamagedCave" | "nextPlayer") => [{ verb: "MoveHelm", to }] as never;
const helmAt = (state: ReturnType<typeof openCaves>["state"], code: string): boolean => state.caves?.helm === idOf(state, code);

describe("MoveHelm", () => {
  it("moves 1 step toward the nearest player: the first player picks among equal steps", () => {
    const table = openCaves({ seats: 2, firstPlayer: 1, caves: { at: ["304130", "304130"] } });
    expect(stepsToward(table.state).sort()).toEqual([idOf(table.state, "304137"), idOf(table.state, "304140")].sort());
    const open = runRecord(table, MOVE("nearest"), { seat: 0 });
    expect(open.window?.kind === "choose" ? open.window.seat : -1).toBe(1);
    const done = choose(table, open, idOf(table.state, "304137"));
    expect(helmAt(done, "304137")).toBe(true);
  });

  it("moves without a question when one step is closer, and counts grid steps, not paths", () => {
    const table = openCaves({ caves: { at: ["304141"], helm: "304139" } });
    expect(stepsToward(table.state)).toEqual([idOf(table.state, "304140")]);
    expect(helmAt(runRecord(table, MOVE("nearest")), "304140")).toBe(true);
  });

  it("does not move when the nearest player is at his cave, and does not turn to a farther player", () => {
    const table = openCaves({ seats: 2, caves: { at: ["304141", "304130"], helm: "304141" } });
    const done = runRecord(table, MOVE("nearest"));
    expect(helmAt(done, "304141")).toBe(true);
    expect(done.window).toBeNull();
  });

  it("moves to the nearest of two players by the grid", () => {
    const table = openCaves({ seats: 2, caves: { at: ["304130", "304140"], helm: "304141" } });
    expect(stepsToward(table.state)).toEqual([idOf(table.state, "304140")]);
  });

  it("goes directly to the one undamaged cave", () => {
    const damaged = Array.from({ length: 11 }, (_, at) => String(304130 + at));
    const table = openCaves({ caves: { at: ["304130"], helm: "304130", damage: damaged } });
    expect(helmAt(runRecord(table, MOVE("undamagedCave")), "304141")).toBe(true);
  });

  it("goes to the cave of the next player after a player at his cave", () => {
    const table = openCaves({ seats: 2, caves: { at: ["304141", "304132"], helm: "304141" } });
    expect(helmAt(runRecord(table, MOVE("nextPlayer")), "304132")).toBe(true);
    const solo = openCaves({ caves: { at: ["304141"], helm: "304141" } });
    expect(helmAt(runRecord(solo, MOVE("nextPlayer")), "304141")).toBe(true);
  });

  it("does not announce a player's move: no mark of movedThisRound", () => {
    const table = openCaves({ caves: { at: ["304130"] } });
    expect(flagged(runRecord(table, MOVE("nearest")), "seat:0", "movedThisRound")).toBe(false);
  });
});

describe("FlipHelm", () => {
  it("shows the other side of Helm in the staging area and keeps his damage", () => {
    const table = openCaves({ staging: [{ code: "304112", damage: 3 }] });
    const done = runRecord(table, [{ verb: "FlipHelm", code: "304112" }] as never);
    const helm = done.cards[idOf(done, "304112")];
    expect([helm?.face, helm?.damage]).toEqual(["B", 3]);
  });
});

describe("the sentinel bar", () => {
  it("bars a sentinel of a player at another cave from defending Helm's attack on another player", () => {
    const table = openCaves({ seats: 2, staging: ["304112"], caves: { at: ["304130", "304135"], helm: "304130" } });
    const helm = idOf(table.state, "304112");
    const barred = { ...table.state, modifiers: [...table.state.modifiers, { instanceId: helm, sourceId: helm, stat: "sentinelBarOtherCaves", amount: 1, until: "endOfGame" }], pendingAttack: { enemyId: helm, seat: 0 } } as never as typeof table.state;
    const stand = table.state.seats[1]!.heroes[0] ?? "";
    expect(sentinelBarReason(barred, stand)).not.toBeNull();
    expect(sentinelBarReason({ ...barred, caves: { ...barred.caves!, at: [barred.caves!.at[0] ?? null, barred.caves!.helm] } }, stand)).toBeNull();
    expect(sentinelBarReason(barred, table.state.seats[0]!.heroes[0] ?? "")).toBeNull();
  });
});
