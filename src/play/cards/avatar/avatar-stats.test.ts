import { beforeAll, describe, expect, it } from "vitest";

import { addModifier } from "../../../rules/core/keywords.ts";
import { definePrinted } from "../../../rules/core/printed.ts";
import { updateCard } from "../../../rules/core/state.ts";
import { buildTable, idsOf, sceneCards, type Table } from "../../../../test/harness/scene.ts";

import { avatarStats } from "./avatar-stats.ts";

// Rules: rr.modifiers, hob.unconscious-characters (data/rules/entries.json). The avatar reads the engine's numbers: printed beside current.
let table: Table;

beforeAll(async () => {
  const base = await sceneCards();
  const cards = new Map(base.cards);
  cards.set("gear", definePrinted({ code: "gear", name: "Gear", type: "attachment", sphere: "tactics", cost: 0 }));
  cards.set("curse", definePrinted({ code: "curse", name: "Curse", type: "attachment", encounterSet: "Evil", cost: 0 }));
  cards.set("place", definePrinted({ code: "place", name: "Place", type: "location", threat: 2, questPoints: 4 }));
  cards.set("aide", definePrinted({ code: "aide", name: "Aide", type: "objective", typeName: "Objective Ally", willpower: 1, attack: 2, defense: 1, health: 3 }));
  table = buildTable({ ...base, cards }, {
    heroes: [{ code: "pal", seat: 0 }],
    ring: "none",
    attached: [{ code: "gear", host: "pal" }, { code: "curse", host: "pal" }],
    staging: ["f3", "place", "aide"],
    resources: 2,
  });
});

describe("avatar stats", () => {
  it("show a hero with a boost: printed beside current, sphere, resources and attachments", () => {
    const pal = idsOf(table, "pal");
    const state = addModifier(table.state, pal, pal, "attack", 2, "endOfPhase");
    const stats = avatarStats(state, table.ctx, pal);
    expect(stats).toMatchObject({ kind: "hero", master: "hero", sphere: "leadership", resources: 2, committed: false, exhausted: false, unconscious: false, active: false });
    expect(stats?.stats).toEqual([
      { stat: "willpower", printed: 1, current: 1 },
      { stat: "attack", printed: 1, current: 3 },
      { stat: "defense", printed: 1, current: 1 },
    ]);
    expect(stats?.hitPoints).toEqual({ printed: 3, current: 3, damage: 0, left: 3 });
    expect(stats?.portrait?.layout).toBe("hero");
    expect(stats?.attachments.map((entry) => [entry.code, entry.sphere, entry.encounter])).toEqual([["gear", "tactics", false], ["curse", null, true]]);
    // The same state object answers from the cache.
    expect(avatarStats(state, table.ctx, pal)).toBe(stats);
  });

  it("show a committed, exhausted and an unconscious hero", () => {
    const pal = idsOf(table, "pal");
    const state = updateCard(table.state, pal, { committed: true, exhausted: true });
    expect(avatarStats(state, table.ctx, pal)).toMatchObject({ committed: true, exhausted: true, unconscious: false, commitStat: "willpower" });
    const down = updateCard(table.state, pal, { exhausted: true, unconscious: true });
    expect(avatarStats(down, table.ctx, pal)).toMatchObject({ exhausted: false, unconscious: true });
  });

  it("show a damaged enemy in the staging area with its engagement cost", () => {
    const enemy = idsOf(table, "f3");
    const state = updateCard(table.state, enemy, { damage: 2 });
    const stats = avatarStats(state, table.ctx, enemy);
    expect(stats).toMatchObject({ kind: "enemy", master: "enemy", resources: null, progress: null, engagementCost: { printed: 50, current: 50 } });
    expect(stats?.stats).toEqual([
      { stat: "threat", printed: 3, current: 3 },
      { stat: "attack", printed: 1, current: 1 },
      { stat: "defense", printed: 1, current: 1 },
    ]);
    expect(stats?.hitPoints).toEqual({ printed: 3, current: 3, damage: 2, left: 1 });
    // Engaged, the cost is no longer shown.
    const engaged = { ...state, cards: { ...state.cards, [enemy]: { ...state.cards[enemy]!, zone: "engaged" as const } } };
    expect(avatarStats(engaged, table.ctx, enemy)?.engagementCost).toBeNull();
  });

  it("show a location with progress and whether it is the active one", () => {
    const place = idsOf(table, "place");
    const state = updateCard(table.state, place, { progress: 3 });
    const stats = avatarStats(state, table.ctx, place);
    expect(stats).toMatchObject({ kind: "location", master: "location", progress: 3, hitPoints: null, active: false });
    expect(stats?.stats).toEqual([
      { stat: "threat", printed: 2, current: 2 },
      { stat: "questPoints", printed: 4, current: 4 },
    ]);
    expect(stats?.portrait?.layout).toBe("location");
    // Away from the active place only progress is shown, and only once there is some.
    expect(stats?.questPointsTotal).toBeNull();
    expect(avatarStats(table.state, table.ctx, place)?.progress).toBeNull();
    // The active location has one progress badge against the quest points, which leave its strip.
    const active = updateCard(state, place, { zone: "activeLocation" });
    const now = avatarStats(active, table.ctx, place);
    expect(now?.active).toBe(true);
    expect([now?.progress, now?.questPointsTotal]).toEqual([3, 4]);
    expect(now?.stats.map((entry) => entry.stat)).toEqual(["threat"]);
    expect(avatarStats(updateCard(table.state, place, { zone: "activeLocation" }), table.ctx, place)?.progress).toBe(0);
  });

  it("show a character objective as an ally frame with its own portrait layout", () => {
    const aide = idsOf(table, "aide");
    const stats = avatarStats(table.state, table.ctx, aide);
    expect(stats).toMatchObject({ kind: "objective", master: "objectiveAlly", portrait: { layout: "objective" }, resources: null });
    expect(stats?.stats.map((entry) => entry.stat)).toEqual(["willpower", "attack", "defense"]);
    expect(stats?.hitPoints?.left).toBe(3);
  });

  it("show nothing for a card out of play", () => {
    expect(avatarStats(table.state, table.ctx, "missing")).toBeNull();
  });
});
