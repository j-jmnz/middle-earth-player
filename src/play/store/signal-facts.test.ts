import { describe, expect, it } from "vitest";

import { menuRowsOf } from "./signal-facts";
import type { ReduceContext, ScenarioState } from "./store";

const ctx = { effects: [], cards: new Map([["h", { code: "h", name: "Aragorn", type: "hero" }], ["l", { code: "l", name: "Orc", type: "enemy" }], ["x", { code: "x", name: "Mist", type: "location" }], ["t", { code: "t", name: "Snare", type: "treachery" }], ["q", { code: "q", name: "Quest", type: "quest" }]]) } as unknown as ReduceContext;
const game = {
  cards: {
    a: { id: "a", code: "h", zone: "heroes", controller: 0 },
    b: { id: "b", code: "h", zone: "heroes", controller: 1 },
    e: { id: "e", code: "l", zone: "staging", controller: null },
    x: { id: "x", code: "x", zone: "activeLocation", controller: null },
    t: { id: "t", code: "t", zone: "attached", controller: null },
    u: { id: "u", code: "t", zone: "encounterDeck", controller: null },
    q: { id: "q", code: "q", zone: "questStage", controller: null },
  },
} as unknown as ScenarioState;

describe("the card menu's rows", () => {
  it("offers View and Point on any card", () => {
    expect(menuRowsOf(game, ctx, 0, "e", true, null)).toEqual(["view", "point"]);
  });
  it("offers a prepared answer on an own character while the other player decides", () => {
    expect(menuRowsOf(game, ctx, 0, "a", true, null)).toEqual(["view", "point", "defend", "commit"]);
  });
  it("offers it on no card of the other player, when it is this player's turn, or to a spectator", () => {
    expect(menuRowsOf(game, ctx, 0, "b", true, null)).toEqual(["view", "point"]);
    expect(menuRowsOf(game, ctx, 0, "a", false, null)).toEqual(["view", "point"]);
    expect(menuRowsOf(game, ctx, null, "a", true, null)).toEqual(["view", "point"]);
  });
  it("offers no commit to prepare once the player's turn to commit is over (faq.commit-at-once)", () => {
    expect(menuRowsOf({ ...game, commits: [0] }, ctx, 0, "a", true, null)).toEqual(["view", "point", "defend"]);
    expect(menuRowsOf({ ...game, commits: [1] }, ctx, 0, "a", true, null)).toEqual(["view", "point", "defend", "commit"]);
  });
  it("offers Do not commit and Clear while a commit holds the card", () => {
    expect(menuRowsOf(game, ctx, 0, "a", true, { kind: "commit", cardIds: ["a"], round: 1 })).toEqual(["view", "point", "defend", "uncommit", "clear"]);
  });
});

describe("the fixed phrases in the card menu", () => {
  it("offers none while the room does not read them, so the table is as it was", () => {
    expect(menuRowsOf(game, ctx, 0, "e", true, null, false)).toEqual(["view", "point"]);
  });
  it("offers four on an enemy, two on a location or a treachery in play, and none on the quest card, a hero or a pile", () => {
    expect(menuRowsOf(game, ctx, 0, "e", false, null, true)).toEqual(["view", "takeEnemy", "canDefend", "needHelp", "leaveIt", "point"]);
    expect(menuRowsOf(game, ctx, 0, "x", false, null, true)).toEqual(["view", "needHelp", "leaveIt", "point"]);
    expect(menuRowsOf(game, ctx, 0, "t", false, null, true)).toEqual(["view", "needHelp", "leaveIt", "point"]);
    for (const none of ["q", "b", "u"]) expect(menuRowsOf(game, ctx, 0, none, false, null, true)).toEqual(["view", "point"]);
  });
  it("offers none to a spectator, and keeps the prepared rows after Point", () => {
    expect(menuRowsOf(game, ctx, null, "e", false, null, true)).toEqual(["view", "point"]);
    expect(menuRowsOf(game, ctx, 0, "a", true, null, true)).toEqual(["view", "point", "defend", "commit"]);
  });
});
