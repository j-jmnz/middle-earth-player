import { describe, expect, it } from "vitest";

import { openCaves } from "../../../../../test/harness/caves-kit.ts";
import { idOf } from "../../../../../test/harness/scene-kit.ts";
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
});
