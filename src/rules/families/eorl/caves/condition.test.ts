import { describe, expect, it } from "vitest";

import { openCaves } from "../../../../../test/harness/caves/caves-kit.ts";
import { idOf } from "../../../../../test/harness/scene-kit.ts";
import { spawn } from "../../../core/zones.ts";
import { holds } from "../../../interpret/conditions.ts";
import type { Condition } from "../../../../catalog/boundary.ts";

// Rules: alep.cave, alep.caves-movement, alep.search-this-cave; ledger lines 304142:B:3, 304143:B:1, 304116:A:2, 304114:A:2.
const cond = (where: string, is?: boolean): Condition => ({ kind: "cave", where, ...(is === undefined ? {} : { is }) }) as never;
const ask = (table: ReturnType<typeof openCaves>, where: string, scope: { actor?: number; sourceId?: string | null } = {}, is?: boolean): boolean =>
  holds(table.state, cond(where, is), { actor: scope.actor ?? 0, sourceId: scope.sourceId ?? null, returned: 0 } as never, table.ctx);

describe("the cave condition", () => {
  it("atSource: the actor's token is on the cave the record is on", () => {
    const table = openCaves({ caves: { at: ["304135"] } });
    expect(ask(table, "atSource", { sourceId: idOf(table.state, "304135") })).toBe(true);
    expect(ask(table, "atSource", { sourceId: idOf(table.state, "304134") })).toBe(false);
    expect(ask(table, "atSource", { sourceId: idOf(table.state, "304134") }, false)).toBe(true);
  });

  it("oneUndamaged: exactly 1 cave holds no damage token", () => {
    const damaged = Array.from({ length: 11 }, (_, at) => String(304130 + at));
    expect(ask(openCaves({ caves: { damage: damaged } }), "oneUndamaged")).toBe(true);
    expect(ask(openCaves({ caves: { damage: damaged.slice(1) } }), "oneUndamaged")).toBe(false);
    expect(ask(openCaves({ caves: { damage: [...damaged, "304141"] } }), "oneUndamaged")).toBe(false);
  });

  it("helmAtPlayer: Helm's token is on a cave a player's token is on", () => {
    expect(ask(openCaves({ caves: { at: ["304135"], helm: "304135" } }), "helmAtPlayer")).toBe(true);
    expect(ask(openCaves({ caves: { at: ["304135"], helm: "304141" } }), "helmAtPlayer")).toBe(false);
  });

  it("allAtUndamaged: every player is at the one undamaged cave", () => {
    const damaged = Array.from({ length: 11 }, (_, at) => String(304130 + at));
    expect(ask(openCaves({ seats: 2, caves: { damage: damaged, at: ["304141", "304141"] } }), "allAtUndamaged")).toBe(true);
    expect(ask(openCaves({ seats: 2, caves: { damage: damaged, at: ["304141", "304130"] } }), "allAtUndamaged")).toBe(false);
    expect(ask(openCaves({ seats: 2, caves: { at: ["304141", "304141"] } }), "allAtUndamaged")).toBe(false);
  });

  it("atStream: the actor's cave has the trait Stream", () => {
    expect(ask(openCaves({ caves: { at: ["304132"] } }), "atStream")).toBe(true);
    expect(ask(openCaves({ caves: { at: ["304130"] } }), "atStream")).toBe(false);
  });

  it("canSearch: the cave holds a clue, and the Horn's cave needs every player at it once stage 2B holds the table flag", () => {
    const undamagedOnly = Array.from({ length: 11 }, (_, at) => String(304130 + at));
    const base = openCaves({ seats: 2, caves: { damage: undamagedOnly, at: ["304141", "304130"] } });
    const horn = spawn(base.state, "304111", { zone: "under", locationId: idOf(base.state, "304141") }, "down");
    const table = { ...base, state: horn.state };
    const scope = { sourceId: idOf(table.state, "304141") };
    expect(ask(table, "canSearch", scope)).toBe(true);
    const bare = openCaves();
    expect(ask(bare, "canSearch", { sourceId: idOf(bare.state, "304141") })).toBe(false);
    const barred = { ...table, state: { ...table.state, modifiers: [...table.state.modifiers, { instanceId: "table", sourceId: "table", stat: "searchNeedsAllPlayers", amount: 1, until: "endOfGame" }] } } as typeof table;
    expect(ask(barred, "canSearch", scope)).toBe(false);
  });

  it("progressHere and canMove read the actor's cave", () => {
    const table = openCaves({ caves: { at: ["304130"], progress: { "304130": 4 } } });
    expect(ask(table, "progressHere")).toBe(true);
    expect(holds(table.state, { kind: "cave", where: "progressHere", atLeast: 5 } as never, { actor: 0, sourceId: null, returned: 0 } as never, table.ctx)).toBe(false);
    expect(ask(table, "canMove")).toBe(true);
    // Dead End in the top-left corner connects only west, and nothing lies there.
    expect(ask(openCaves({ caves: { at: ["304131"], cells: ["304131", "304130", ...["304132", "304133", "304134", "304135", "304136", "304137", "304138", "304139", "304140", "304141"]] } }), "canMove")).toBe(false);
  });
});
