import { describe, expect, it } from "vitest";

import { updateCard } from "../../../rules/core/state.ts";
import { moveCard } from "../../../rules/core/zones.ts";
import { answering, drive, fight, fightEnemy, finish, idOf, opened, revealFromTop, send, tableFromLayout, zoneOf, type Layout, type LayoutTable, type Run } from "../../../../test/harness/scene-kit.ts";

// Audit of Pies for the Party, the moments where two lines meet: a shadow that changes the defense, an elimination in the middle of an effect, Protector of the Pies against an attack, an exchanged Food.

const [MINCE, PORK, COTTAGE] = ["307052", "307054", "307055"];
const [ROAD, RASCALS, HANKERING, MARKET, PROTECTOR, TOLL, RISE, BOUNCER, TAVERN] = ["307050", "307051", "307059", "307060", "307061", "307062", "307048", "307047", "307028"];
const SPEARMAN = "01029";

const make = (layout: Layout): LayoutTable => tableFromLayout("pies-for-the-party", { timeCounters: 5, ...layout }, { extra: [SPEARMAN] });
const card = (state: LayoutTable["state"], code: string) => state.cards[idOf(state, code)]!;
const count = (state: LayoutTable["state"], code: string, zone: string): number => Object.values(state.cards).filter((one) => one.code === code && one.zone === zone).length;
const food = (state: LayoutTable["state"], code: string): number => card(state, code).resources;
const mine = (code: string, resources = 5, seat = 0) => ({ code, seat, resources });
const attack = (shadow: string, enemy: string, layout: Layout, options: Parameters<typeof fightEnemy>[4] = {}) => fightEnemy((asked: Layout) => make(asked), shadow, enemy, layout, options);
const worn = { code: PROTECTOR, to: "dh1", encounter: true as const };

/** The attack under way, fought until it is over. */
const fought = (made: LayoutTable, from: Run, options: Parameters<typeof fight>[3] = {}): Run => {
  let seen = false;
  return fight(made, from, (state) => {
    seen ||= state.pendingAttack != null;
    return seen && state.pendingAttack == null && state.window?.kind !== "choose";
  }, options);
};
const hankering = (layout: Layout, options: Parameters<typeof fight>[3] = {}, tweak: (made: LayoutTable) => LayoutTable["state"] = (made) => made.state) => {
  const made = make({ deck: ["f0", "f0", "f0"], ...layout });
  const shown = revealFromTop(tweak(made), made.ctx, HANKERING, []);
  return fought(made, { state: shown.state, steps: [] }, options).state;
};

describe("a shadow that takes the defender away", () => {
  it("307054:A:1 Pork Pies damage from a shadow destroys the defender: the attack is undefended", () => {
    const made = make({ phase: "Encounter", engaged: [{ code: HANKERING, seat: 0 }], play: [mine(PORK)], deck: [TOLL, "f0"] });
    const hurt = updateCard(made.state, made.hero, { damage: 5 });
    const picks = answering("food", "dh1", "dh1");
    const run = fought(made, send(opened(made, hurt), { type: "DeclineEngage" }, made.ctx), { defender: "dh1", choose: picks.pick });
    // 1 of the 2 damage destroys dh1, the other lands on dh2, which then takes the undefended attack of 3.
    expect([zoneOf(run.state, "dh1"), card(run.state, "dh2").damage]).toEqual(["discard", 4]);
  });
});

describe("307051 Rascals with Protector of the Pies and other defenders", () => {
  it("307061:A:1 Protector takes the token the Rascals would take", () => {
    const done = attack("f0", RASCALS, { play: [mine(COTTAGE)], attached: [worn] }, { undefended: true, defender: (made) => made.hero2 });
    const state = done.run.state;
    expect([food(state, COTTAGE), card(state, "dh1").damage, card(state, "dh2").damage, zoneOf(state, PROTECTOR)]).toEqual([5, 1, 0, "encounterDiscard"]);
  });

  it("307051:A:2 a second attack by an East Road shadow takes a second token, after Protector took the first", () => {
    const done = attack(ROAD, RASCALS, { play: [mine(COTTAGE)], attached: [worn], deck: [ROAD, "f0", "f0"] }, { undefended: true, defender: (made) => made.hero2 });
    expect([food(done.run.state, COTTAGE), card(done.run.state, "dh1").damage]).toEqual([4, 1]);
  });

  it("307051:A:2 a Sentinel defender of another player is not yours: it takes the damage and no token goes", () => {
    const made = make({ seats: 2, phase: "Encounter", engaged: [{ code: RASCALS, seat: 0 }], play: [mine(COTTAGE, 5, 0), mine(MINCE, 5, 1), { code: SPEARMAN, seat: 1 }], deck: ["f0", "f0"] });
    const run = fought(made, send(opened(made), { type: "DeclineEngage" }, made.ctx), { defender: SPEARMAN });
    expect([card(run.state, SPEARMAN).damage, food(run.state, COTTAGE), food(run.state, MINCE)]).toEqual([1, 5, 5]);
  });

  it("307054:A:1 the Rascals' token on Pork Pies deals its 2 damage and the attack still ends", () => {
    const done = attack("f0", RASCALS, { play: [mine(PORK)] }, { undefended: true, pick: answering("dh2", "dh2").pick });
    expect([food(done.run.state, PORK), card(done.run.state, "dh1").damage, card(done.run.state, "dh2").damage, done.run.state.pendingAttack]).toEqual([4, 0, 2, null]);
  });
});

describe("307051 Rascals cannot be destroyed", () => {
  it("307051:A:1 Indestructible: damage stays on it and it stays engaged", () => {
    const made = make({ phase: "PlayerAttacks", engaged: [{ code: RASCALS, damage: 20 }], play: [mine(COTTAGE)] });
    const start = opened(made);
    const sent = send(start, { type: "DeclareAttackers", enemyId: idOf(start.state, RASCALS), attackerIds: [made.hero, made.hero2] }, made.ctx);
    const state = drive(made, sent, (now) => now.window?.kind === "playerAttack" || now.phase !== "Combat").state;
    expect([zoneOf(state, RASCALS), card(state, RASCALS).damage]).toEqual(["engaged", 24]);
  });
});

describe("an elimination in the middle of an effect", () => {
  it("307059:A:2 the attack destroys the first player's last hero: the Hobbit is still discarded, the other player goes on", () => {
    const state = hankering({ seats: 2, play: [mine(COTTAGE, 5, 0), mine(MINCE, 5, 1)] }, {}, (made) => moveCard(updateCard(made.state, made.hero, { damage: 5 }), made.hero2, { zone: "discard", seat: 0 }));
    expect([state.seats[0]!.eliminated, state.lost, food(state, MINCE)]).toEqual([true, false, 5]);
    expect(zoneOf(state, HANKERING)).toBe("encounterDiscard");
  });

  it("307050:A:2 the first Hungry attack eliminates the first player: the other Hungry enemy does not attack and travel is done", () => {
    const made = make({ seats: 2, phase: "Travel", staging: [ROAD, "f0"], engaged: [{ code: RASCALS, seat: 0 }, { code: RASCALS, seat: 0 }], play: [mine(COTTAGE, 1, 0), mine(MINCE, 5, 1)], deck: ["f0", "f0", "f0"] });
    const run = fought(made, send(opened(made), { type: "Travel", locationId: idOf(made.state, ROAD) }, made.ctx), {});
    expect([run.state.seats[0]!.eliminated, run.state.lost, run.state.pendingAttack, zoneOf(run.state, ROAD), food(run.state, MINCE)]).toEqual([true, false, null, "activeLocation", 5]);
    expect(count(run.state, RASCALS, "staging")).toBe(2);
  });

  it("307060:A:2 with the other player eliminated there is only one player: a set-aside Food may be taken", () => {
    const made = make({ seats: 2, active: { code: MARKET, progress: 3 }, setAside: [PORK], play: [mine(COTTAGE, 2, 0), mine(MINCE, 1, 1)], deck: ["f0", "f0", "f0"] });
    const steps: Parameters<typeof revealFromTop>[3] = [];
    const tolled = finish({ state: revealFromTop(made.state, made.ctx, TOLL, steps).state, steps }, made.ctx, answering("food", "food").pick).state;
    expect(tolled.seats[1]!.eliminated).toBe(true);
    const start = opened(made, { ...tolled, mode: "questCommit", phase: "Quest", window: { kind: "pass" } });
    const after = drive(made, send(start, { type: "Commit", cardIds: [made.hero, made.hero2] }, made.ctx), (state) => state.phase !== "Quest", answering("swap").pick).state;
    expect([zoneOf(after, PORK), food(after, PORK), zoneOf(after, COTTAGE)]).toEqual(["play", 1, "setAside"]);
    expect(after.cards[idOf(after, PORK)]!.controller).toBe(0);
  });

  it("307048:A:2 an eliminated player is not counted for the locations needed", () => {
    const made = make({ seats: 2, staging: [TAVERN], deck: [ROAD, "f0"] });
    const out = { ...made.state, seats: made.state.seats.map((seat, at) => (at === 1 ? { ...seat, eliminated: true } : seat)) } as unknown as LayoutTable["state"];
    const state = finish({ state: revealFromTop(out, made.ctx, RISE, []).state, steps: [] }, made.ctx).state;
    expect(count(state, ROAD, "encounterDeck")).toBe(1);
  });
});

describe("other moments", () => {
  it("307060:A:2 after an exchange the Food's Forced effect acts on its new controller", () => {
    const made = make({ seats: 2, active: { code: MARKET, progress: 3 }, play: [mine(COTTAGE, 4, 0), mine(MINCE, 4, 1)], deck: ["f0", "f0", "f0"] });
    const start = opened(made);
    const swapped = drive(made, send(start, { type: "Commit", cardIds: [made.hero, made.hero2] }, made.ctx), (state) => state.phase !== "Quest", answering("pair:0:1").pick).state;
    const state = finish({ state: revealFromTop(swapped, made.ctx, TOLL, []).state, steps: [] }, made.ctx, answering("food", "food").pick).state;
    expect([food(state, MINCE), food(state, COTTAGE), state.seats[0]!.threat, state.seats[1]!.threat - swapped.seats[1]!.threat]).toEqual([3, 3, swapped.seats[0]!.threat, 3]);
  });

  it("307062:A:1 the Road is heard again after the round ends", () => {
    const made = make({ phase: "Travel", deck: ["f0"], play: [mine(COTTAGE)] });
    const tolled = finish({ state: revealFromTop(made.state, made.ctx, TOLL, []).state, steps: [] }, made.ctx).state;
    expect(tolled.modifiers.some((one) => one.stat === "piesNoRoadTravel")).toBe(true);
    const next = drive(made, opened(made, { ...tolled, mode: "travel", window: { kind: "travel" } }), (state) => state.phase === "Planning").state;
    expect(next.modifiers.some((one) => one.stat === "piesNoRoadTravel")).toBe(false);
  });

  it("307098:A:1 with no encounter card anywhere the tokens are still placed up to 5", () => {
    const made = make({ phase: "Travel", timeCounters: 1, play: [mine(COTTAGE, 2)] });
    const state = drive(made, opened(made), (now) => now.phase === "Planning").state;
    expect([food(state, COTTAGE), state.lost]).toEqual([5, false]);
  });

  it("307047:A:2 the Bouncer of an eliminated player returns to staging and keeps its location", () => {
    const made = make({ seats: 2, play: [mine(COTTAGE, 1, 0), mine(MINCE, 5, 1)], deck: [ROAD, "f0"] });
    const guarded = finish({ state: revealFromTop(made.state, made.ctx, BOUNCER, []).state, steps: [] }, made.ctx).state;
    const state = finish({ state: revealFromTop(guarded, made.ctx, TOLL, []).state, steps: [] }, made.ctx, answering("food", "food").pick).state;
    expect([state.seats[0]!.eliminated, zoneOf(state, BOUNCER), count(state, ROAD, "staging")]).toEqual([true, "staging", 0]);
  });
});
