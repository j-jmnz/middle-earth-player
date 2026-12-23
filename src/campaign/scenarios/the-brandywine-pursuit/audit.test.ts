import { describe, expect, it } from "vitest";

import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { idOf, opened, send, zoneOf } from "../../../../test/harness/scene-kit.ts";
import { AXE, CURRENT, DETOUR, DROGO, FALLS, FIREFOOT, GORGE, ROCKS, SANDBANK, SCOUT, TORCH, WHITE, activeCode, card, damageOn, has, inZone, lineShows, make, nextRound, offered, on, quest, raft, reveal, strike, tokens } from "./audit-kit.ts";

// Audit of the printed lines of Makeshift Raft (310085) and Drogo Baggins (310086), from data/printed/fell-summer.json and docs/scenarios/fell-summer/the-brandywine-pursuit.md.

const HAND = ["ally", AXE, FIREFOOT, "attachment", "filler"];
const planning = (limit: number, effects: Parameters<typeof make>[1], layout: Parameters<typeof make>[0] = {}) =>
  make({ phase: "Planning", play: [raft(limit), "ally"], hand: HAND, heroResources: 9, deck: ["f0"], ...layout }, effects);
const playable = (made: ReturnType<typeof make>) => {
  const { state } = opened(made);
  return Object.fromEntries(HAND.map((code) => [code, has(state, "PlayCard", code, made)]));
};

describe("310085:A:1 the Raft's limit", () => {
  lineSpec("310085:A:1", "at the limit no character, Item card or Mount card is played; an event and another attachment are", (effects) => {
    // Two heroes and one ally against 3 tokens.
    expect(playable(planning(3, effects))).toEqual({ ally: false, [AXE]: false, [FIREFOOT]: false, attachment: true, filler: true });
    expect(playable(planning(4, effects))).toEqual({ ally: true, [AXE]: true, [FIREFOOT]: true, attachment: true, filler: true });
  });

  it("310085:A:1 Drogo counts while controlled; the Raft itself does not", () => {
    expect(playable(planning(4, undefined, { play: [raft(4), "ally", DROGO] })).ally).toBe(false);
    expect(playable(planning(5, undefined, { play: [raft(5), "ally", DROGO] })).ally).toBe(true);
  });

  it("310085:A:1 an Item in play counts, and on another player's hero counts for its controller", () => {
    expect(playable(planning(4, undefined, { seats: 2, play: [raft(4), raft(15, 1), "ally"], attached: [{ code: AXE, to: "dh3" }] })).ally).toBe(false);
    expect(playable(planning(5, undefined, { seats: 2, play: [raft(5), raft(15, 1), "ally"], attached: [{ code: AXE, to: "dh3" }] })).ally).toBe(true);
  });

  it("310085:A:1 each player has their own limit: the other player's full Raft stops nothing of mine", () => {
    const made = planning(5, undefined, { seats: 2, play: [raft(5), raft(1, 1), "ally"], hand: HAND.map((code) => ({ code, seat: 0 })) });
    expect(playable(made).ally).toBe(true);
  });

  lineShows("310085:A:1", "tokens fall below the count: the player discards at once, their choice, Drogo not among them", (effects) => {
    // Submerged Rocks takes 2 of 5 tokens: 2 heroes, Drogo and an ally are 4 cards.
    const made = make({ play: [raft(5), DROGO, "ally"], deck: ["f0"] }, effects);
    const after = reveal(made, ROCKS, { answers: ["raft", "ally"] });
    expect(tokens(after.state)).toBe(3);
    expect(zoneOf(after.state, "ally")).toBe("discard");
    expect(after.asked[1]).toContain(made.hero);
    expect(after.asked[1]).not.toContain(idOf(after.state, DROGO));
    expect(zoneOf(after.state, DROGO)).toBe("play");
  });

  it("310085:A:1 two over the limit: two cards go, an attachment's host takes it with it", () => {
    const made = make({ play: [raft(4), "ally"], attached: [{ code: AXE, to: "ally" }], deck: ["f0"] });
    const host = reveal(made, ROCKS, { answers: ["raft", "ally"] });
    expect([tokens(host.state), zoneOf(host.state, "ally"), zoneOf(host.state, AXE), zoneOf(host.state, "dh1"), zoneOf(host.state, "dh2")]).toEqual([2, "discard", "discard", "heroes", "heroes"]);
    const item = reveal(made, ROCKS, { answers: ["raft", AXE, "ally"] });
    expect([zoneOf(item.state, AXE), zoneOf(item.state, "ally")]).toEqual(["discard", "discard"]);
  });

  it("310085:A:1 only the player over the limit discards", () => {
    const made = make({ seats: 2, play: [raft(3), raft(9, 1), { code: "ally", seat: 0 }, { code: SCOUT, seat: 1 }], deck: ["f0"] });
    const after = reveal(made, WHITE, { answers: ["ally"] });
    expect([tokens(after.state, 0), tokens(after.state, 1), zoneOf(after.state, "ally"), zoneOf(after.state, SCOUT)]).toEqual([2, 8, "discard", "play"]);
  });

  it("310085:A:1 no token left: every character goes and the player is eliminated, the other plays on", () => {
    const made = make({ seats: 2, play: [raft(1), raft(9, 1)], deck: ["f0"] });
    const after = reveal(made, WHITE);
    expect([after.state.seats[0]!.eliminated, after.state.seats[1]!.eliminated, after.state.lost]).toEqual([true, false, false]);
  });
});

/** The first player's ally-less attack that destroys a Torch Wielder with 3 damage already. */
const kill = (effects: Parameters<typeof make>[1], layout: Parameters<typeof make>[0]) => make({ phase: "PlayerAttacks", play: [raft(9)], engaged: [{ code: TORCH, seat: 0 }], deck: ["f0"], ...layout }, effects);

describe("310085:A:2 the Response", () => {
  lineSpec("310085:A:2", "after a Brigand engaged with you is destroyed, 2 tokens", (effects) => {
    const made = kill(effects, { engaged: [{ code: TORCH, seat: 0, damage: 3 }] });
    const after = strike(made, TORCH, ["dh1", "dh2"], { use: ["310085:response:1"] });
    expect(tokens(after.state)).toBe(11);
  });

  it("310085:A:2 an enemy that is not a Brigand gives nothing", () => {
    const made = kill(undefined, { engaged: [{ code: "f0", seat: 0, damage: 2 }], deck: ["treachery"] });
    const after = strike(made, "f0", ["dh1", "dh2"], { use: ["310085:response:1"] });
    expect([tokens(after.state), after.used, zoneOf(after.state, "f0")]).toEqual([9, [], "encounterDiscard"]);
  });

  // Thuggish Thrower: a Brigand with Defense 1 and 4 hit points, so one hero's attack (2) destroys one with 3 damage.
  const THROWER = "307045";
  const wounded = (seat = 0) => ({ code: THROWER, seat, damage: 3 });

  it("310085:A:2 once per round, and again in the next round", () => {
    const made = kill(undefined, { engaged: [wounded(), wounded(), wounded()], deck: ["treachery", "treachery", "treachery", "treachery", "treachery", "treachery", "treachery"] });
    const one = strike(made, THROWER, ["dh1"], { use: ["310085:response:1"] });
    expect([tokens(one.state), one.used]).toEqual([11, ["310085:response:1"]]);
    const two = strike(made, THROWER, ["dh2"], { use: ["310085:response:1"] }, one);
    expect([tokens(two.state), two.used]).toEqual([11, []]);
    // The next round: 1 token goes at the end of this one, then the third is destroyed.
    const next = on(made, two, (state) => state.round === 1 && state.window?.kind === "playerAttack", { onto: "dh1" });
    expect(tokens(next.state)).toBe(10);
    const three = strike(made, THROWER, ["dh1"], { use: ["310085:response:1"] }, next);
    expect([tokens(three.state), three.used]).toEqual([12, ["310085:response:1"]]);
  });

  it("310085:A:2 two players: the Raft of the player the Brigand was engaged with, each once", () => {
    const made = kill(undefined, { seats: 2, play: [raft(9, 0), raft(9, 1)], engaged: [wounded(1), wounded(0)] });
    const mine = strike(made, THROWER, ["dh1"], { use: ["310085:response:1"] });
    expect([tokens(mine.state, 0), tokens(mine.state, 1)]).toEqual([11, 9]);
    const theirs = on(made, mine, (state) => state.window?.kind === "playerAttack" && state.activeSeat === 1);
    const target = theirs.state.seats[1]!.engaged[0]!;
    const sent = send(theirs, { type: "DeclareAttackers", enemyId: target, attackerIds: [idOf(theirs.state, "dh3")] }, made.ctx);
    const done = on(made, sent, (state) => state.phase !== "Combat", { use: ["310085:response:1"] });
    // 9, 2 more each, and 1 off each at the end of the round.
    expect([tokens(done.state, 0), tokens(done.state, 1)]).toEqual([10, 10]);
  });
});

describe("310085:A:3 the end of the round", () => {
  lineShows("310085:A:3", "1 token when no active location was explored, each Raft", (effects) => {
    const made = make({ seats: 2, play: [raft(9, 0), raft(5, 1)], deck: ["treachery", "treachery"] }, effects);
    const after = nextRound(made, quest(made, []));
    expect([tokens(after.state, 0), tokens(after.state, 1)]).toEqual([8, 4]);
  });

  lineShows("310085:A:3", "2 tokens when an active location was explored, and 1 again the round after", (effects) => {
    const made = make({ seats: 2, play: [raft(9, 0), raft(9, 1)], active: { code: DETOUR, progress: 5 }, piles: { riverDeck: [GORGE] }, deck: ["treachery", "treachery", "treachery", "treachery", "treachery", "treachery"] }, effects);
    const one = nextRound(made, quest(made, ["dh1", "dh2"], { answers: ["exhaust"] }));
    expect([tokens(one.state, 0), tokens(one.state, 1)]).toEqual([7, 7]);
    const two = nextRound(made, one);
    expect([tokens(two.state, 0), tokens(two.state, 1)]).toEqual([6, 6]);
  });

  it("310085:A:3 a Sandbank explored is no active location: 1 token", () => {
    const made = make({ play: [raft(9)], staging: [{ code: SANDBANK, progress: 4 }], active: DETOUR, deck: ["treachery", "treachery"] });
    const questing = quest(made, ["dh1", "dh2"]);
    expect(zoneOf(questing.state, SANDBANK)).toBe("encounterDiscard");
    expect(tokens(nextRound(made, questing).state)).toBe(8);
  });
});

/** The quest explores Congested Detour; the next River card is revealed. */
const explore = (effects: Parameters<typeof make>[1], river: readonly string[], layout: Parameters<typeof make>[0] = {}) =>
  make({ play: [raft(15), DROGO, "ally"], active: { code: DETOUR, progress: 5 }, piles: { riverDeck: [...river] }, deck: ["treachery", "treachery"], ...layout }, effects);

describe("310086:A:1 Drogo cancels a River location", () => {
  lineSpec("310086:A:1", "flips into staging, the When Revealed does not happen, the card is shuffled back and another is revealed and travelled to", (effects) => {
    const made = explore(effects, [FALLS, WHITE, WHITE, WHITE, WHITE, WHITE]);
    const after = quest(made, ["dh1", "dh2"], { use: ["310086:response:1"] });
    expect(after.used).toEqual(["310086:response:1"]);
    expect([card(after.state, DROGO).zone, card(after.state, DROGO).face, card(after.state, DROGO).controller]).toEqual(["staging", "B", null]);
    expect(zoneOf(after.state, "ally")).toBe("play");
    expect(activeCode(after.state)).toBe(WHITE);
    // The new card's own When Revealed happens: White Water takes a token.
    expect(tokens(after.state)).toBe(14);
    expect(inZone(after.state, "riverDeck")).toContain(FALLS);
  });

  lineShows("310086:A:1", "also cancels the location Strong Current reveals", (effects) => {
    const made = make({ play: [raft(15), DROGO, "ally"], active: WHITE, piles: { riverDeck: [FALLS] }, deck: ["f0"] }, effects);
    const steps = reveal(made, CURRENT);
    expect(offered(steps.state, made, "310086:response:1")).toBe(true);
    const after = on(made, steps, (state) => state.stack.length === 0, { use: ["310086:response:1"], answers: ["ally"] });
    expect(card(after.state, DROGO).zone).toBe("staging");
    expect(activeCode(after.state)).toBeDefined();
  });

  it("310086:A:1 not offered while he drowns", () => {
    const made = explore(undefined, [WHITE], { play: [raft(15), "ally"], staging: [{ code: DROGO, upgraded: true }] });
    const after = quest(made, ["dh1", "dh2"], { use: ["310086:response:1"] });
    expect(after.used).toEqual([]);
    expect(tokens(after.state)).toBe(14);
  });

  it("310086:A:1 two players: the second player's Drogo, offered to them", () => {
    const made = explore(undefined, [FALLS, WHITE, WHITE, WHITE, WHITE], { seats: 2, play: [raft(15, 0), raft(15, 1), { code: DROGO, seat: 1 }, { code: "ally", seat: 0 }] });
    const after = quest(made, ["dh1", "dh2"], { use: ["310086:response:1"] });
    expect(after.used).toEqual(["310086:response:1"]);
    expect([zoneOf(after.state, "ally"), tokens(after.state, 0), tokens(after.state, 1)]).toEqual(["play", 14, 14]);
  });
});

/** The end of a round with Drogo Drowning, up to the refresh phase's action window. */
const drowning = (effects: Parameters<typeof make>[1], layout: Parameters<typeof make>[0] = {}) => make({ play: [raft(15)], staging: [{ code: DROGO, upgraded: true }], deck: ["treachery", "treachery", "treachery", "treachery", "treachery", "treachery"], ...layout }, effects);
const toRefresh = (made: ReturnType<typeof make>, from = quest(made, [])) => on(made, from, (state) => offered(state, made, "310086:action:1") || state.round > 0);

describe("310086:B:1 taking Drogo back", () => {
  lineSpec("310086:B:1", "in the refresh phase a character is exhausted, he flips, is controlled, and keeps his damage", (effects) => {
    const made = drowning(effects, { staging: [{ code: DROGO, upgraded: true, damage: 1 } as never] });
    const at = toRefresh(made);
    expect(offered(at.state, made, "310086:action:1")).toBe(true);
    const after = on(made, at, (state) => card(state, DROGO).zone === "play" && state.window?.kind !== "choose", { use: ["310086:action:1"], answers: ["dh2"] });
    const drogo = card(after.state, DROGO);
    expect([drogo.zone, drogo.face, drogo.controller, drogo.damage, drogo.code]).toEqual(["play", "A", 0, 1, DROGO]);
    expect([card(after.state, "dh2").exhausted, card(after.state, "dh1").exhausted]).toEqual([true, false]);
    // Flipped back, the drowning damage stops.
    const later = nextRound(made, after);
    expect([damageOn(later.state, DROGO), later.state.lost]).toEqual([1, false]);
  });

  it("310086:B:1 not offered outside the refresh phase, or with no room on the Raft", () => {
    const early = drowning(undefined);
    expect(offered(opened(early).state, early, "310086:action:1")).toBe(false);
    const full = drowning(undefined, { play: [raft(3)] });
    // 3 tokens, 1 off at the end of the round: 2 heroes fill the Raft.
    const later = nextRound(full, quest(full, []), { use: [] });
    const at = on(full, later, (state) => offered(state, full, "310086:action:1") || state.round > 1);
    expect([tokens(later.state), offered(at.state, full, "310086:action:1")]).toEqual([2, false]);
  });

  lineShows("310086:B:1", "any player may trigger it: the second player takes him", (effects) => {
    const made = drowning(effects, { seats: 2, play: [raft(2, 0), raft(15, 1)] });
    const at = toRefresh(made);
    const after = on(made, at, (state) => card(state, DROGO).zone === "play" || state.round > 0, { use: ["310086:action:1"] });
    expect([card(after.state, DROGO).zone, card(after.state, DROGO).controller, card(after.state, "dh3").exhausted]).toEqual(["play", 1, true]);
  });
});

describe("310086:B:2 drowning", () => {
  lineShows("310086:B:2", "1 damage at the end of the round, only on his Drowning side", (effects) => {
    const made = drowning(effects);
    expect(damageOn(nextRound(made, quest(made, [])).state, DROGO)).toBe(1);
    const boating = make({ play: [raft(15), DROGO], deck: ["treachery"] }, effects);
    expect(damageOn(nextRound(boating, quest(boating, [])).state, DROGO)).toBe(0);
  });
});

const REASON = "Drogo Baggins left play";

describe("310086 leaving play loses the game", () => {
  it("310086:B:3 the second drowning damage takes him out of play: the players lose", () => {
    const made = drowning(undefined, { staging: [{ code: DROGO, upgraded: true, damage: 1 } as never] });
    const after = nextRound(made, quest(made, []));
    expect([after.state.lost, after.state.lossReason]).toEqual([true, REASON]);
  });

  it("310086:A:2 destroyed as a defender: the players lose", () => {
    const made = make({ phase: "Encounter", play: [raft(15), { code: DROGO, damage: 1 } as never], engaged: ["f0"], deck: ["treachery", "treachery"] });
    const after = on(made, send(opened(made), { type: "DeclineEngage" }, made.ctx), (state) => state.window?.kind === "playerAttack", { defend: [DROGO] });
    expect([after.state.lost, after.state.lossReason]).toEqual([true, REASON]);
  });

  it("310086:A:2 discarded as the last character a player can give to Submerged Rocks: the players lose", () => {
    const made = make({ play: [raft(3), DROGO], deck: ["f0"] });
    const after = reveal(made, ROCKS, { answers: ["discard", DROGO] });
    expect([after.state.lost, after.state.lossReason]).toEqual([true, REASON]);
  });

  it("310086:A:2 his controller eliminated: the players lose, two players", () => {
    const made = make({ seats: 2, threat: [49, 20], play: [raft(15, 0), raft(15, 1), DROGO], deck: ["treachery", "treachery", "treachery", "treachery"] });
    const after = nextRound(made, quest(made, []));
    expect([after.state.lost, after.state.lossReason]).toEqual([true, REASON]);
  });
});

