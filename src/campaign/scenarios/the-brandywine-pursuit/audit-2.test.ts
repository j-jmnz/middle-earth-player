import { describe, expect, it } from "vitest";

import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { idOf, idsOf, legalIntents, opened, send, statOf, zoneOf } from "../../../../test/harness/scene-kit.ts";
import { ADDER, BEORN, CURRENT, DETOUR, FALLS, GORGE, RAPIDS, RATS, ROCKS, SCOUT, SHORES, SWAMP, TORCH, TUMULT, WATERFALLS, WHITE, activeCode, card, damageOn, inZone, lineShows, make, on, quest, raft, reveal, tokens, type Script } from "./audit-kit.ts";

// Audit of the printed lines of The Brandywine Pursuit's River locations (310088 to 310096), from data/printed/fell-summer.json and docs/scenarios/fell-summer/the-brandywine-pursuit.md.

// Gondorian Spearman (Sentinel) and Silverlode Archer (Ranged) of the Core Set, and a Brigand with no keyword.
const [SPEAR, ARCHER] = ["01029", "01017"];
const THROWER = "307045";

type Extra = Parameters<typeof make>[0];
/** The quest explores Girdley Island Shores (1 progress left) and the River deck's top card comes up. */
const explored = (effects: Parameters<typeof make>[1], river: string, layout: Extra = {}, script: Script = {}) => {
  const made = make({ play: [raft(15)], active: { code: DETOUR, progress: 5 }, piles: { riverDeck: [river] }, deck: ["treachery", "treachery", "treachery"], ...layout }, effects);
  return { made, after: quest(made, ["dh1", "dh2"], script) };
};

describe("310088 Girdley Island Shores", () => {
  lineShows("310088:A:1", "immune to card effects: Strong Current cannot move it", (effects) => {
    const made = make({ play: [raft(15)], active: SHORES, piles: { riverDeck: [WHITE] }, deck: ["f0"] }, effects);
    const after = reveal(made, CURRENT);
    expect(activeCode(after.state)).toBe(SHORES);
    expect(zoneOf(after.state, WHITE)).toBe("staging");
  });

  const shores = (effects: Parameters<typeof make>[1], layout: Extra = {}) => make({ seats: 2, play: [raft(9, 0), raft(9, 1)], hand: [{ code: "ally", seat: 1 }], active: { code: SHORES, progress: 2 }, piles: { riverDeck: [TUMULT] }, deck: ["treachery", "treachery", "treachery", "treachery", "treachery"], ...layout }, effects);
  const exploreShores = (made: ReturnType<typeof make>, answers: readonly string[]) => quest(made, ["dh1", "dh2"], { use: ["310088:response:1"], answers });

  lineShows("310088:A:2", "explored: each player takes 2 tokens or puts an ally of cost 3 or less into play", (effects) => {
    const made = shores(effects);
    const after = exploreShores(made, ["ally"]);
    expect(after.used).toEqual(["310088:response:1"]);
    expect([tokens(after.state, 0), tokens(after.state, 1), zoneOf(after.state, "ally")]).toEqual([11, 9, "play"]);
    expect(card(after.state, "ally").controller).toBe(1);
  });

  it("310088:A:2 an ally of cost 6 is no option, nor any ally with no room on the Raft; the Response may be passed", () => {
    for (const layout of [{ hand: [{ code: BEORN, seat: 0 }] }, { play: [raft(2, 0), raft(9, 1)], hand: [{ code: "ally", seat: 0 }] }]) {
      const after = exploreShores(shores(undefined, layout), []);
      expect(after.state.seats[0]!.hand).toHaveLength(1);
    }
    const passed = quest(shores(undefined), ["dh1", "dh2"]);
    expect([zoneOf(passed.state, SHORES), passed.used]).toEqual(["victory", []]);
  });
});

/** The encounter phase with a Thuggish Thrower (engagement cost 41) in staging and the player at 1 threat. */
const engaging = (effects: Parameters<typeof make>[1], layout: Extra) => {
  const made = make({ phase: "Encounter", play: [raft(15)], threat: [1, 1], staging: [THROWER, "f0"], ...layout }, effects);
  const after = on(made, send(opened(made), { type: "DeclineEngage" }, made.ctx), (state) => state.phase === "Combat");
  return [zoneOf(after.state, THROWER), zoneOf(after.state, "f0")];
};

describe("310089 Buckland Waterfalls", () => {
  lineShows("310089:A:1", "while active Brigands engage at 50 less; others do not", (effects) => {
    expect(engaging(effects, { active: WATERFALLS })).toEqual(["engaged", "staging"]);
    expect(engaging(effects, { active: DETOUR })).toEqual(["staging", "staging"]);
  });

  lineShows("310089:A:2", "When Revealed: discard to 1 Brigand and add it to staging, two players too", (effects) => {
    for (const seats of [1, 2] as const) {
      const { after } = explored(effects, WATERFALLS, { seats, play: [raft(15, 0), raft(15, 1)], deck: ["treachery", "treachery", "f0", THROWER, TORCH] });
      expect(activeCode(after.state)).toBe(WATERFALLS);
      expect(inZone(after.state, "staging")).toContain(THROWER);
      expect(inZone(after.state, "staging")).not.toContain(TORCH);
      expect(zoneOf(after.state, TORCH)).toBe("encounterDeck");
    }
  });
});

describe("310090 Congested Detour", () => {
  lineShows("310090:A:1", "while active the quest has battle: attack counts", (effects) => {
    // Beorn: 1 Willpower, 3 Attack.
    const made = make({ play: [raft(15), BEORN], active: DETOUR, deck: ["treachery"] }, effects);
    expect(card(quest(made, [BEORN]).state, DETOUR).progress).toBe(3);
    const off = make({ play: [raft(15), BEORN], active: TUMULT, deck: ["treachery"] }, effects);
    expect(card(quest(off, [BEORN], { answers: ["willpower"] }).state, TUMULT).progress).toBe(0);
  });

  lineShows("310090:A:2", "When Revealed: each player exhausts a character of theirs or raises threat by 5", (effects) => {
    const made = make({ seats: 2, play: [raft(15, 0), raft(15, 1)], active: { code: GORGE, progress: 7 }, piles: { riverDeck: [DETOUR] }, deck: ["treachery", "treachery"], exhaustedCards: [] }, effects);
    const before = made.state.seats.map((seat) => seat.threat);
    // dh2 and dh3 stay ready: the first player exhausts, the second takes the threat.
    const after = quest(made, ["dh1"], { answers: ["exhaust", "threat"] });
    expect(activeCode(after.state)).toBe(DETOUR);
    expect([after.state.seats[0]!.threat - before[0]!, after.state.seats[1]!.threat - before[1]!]).toEqual([0, 5]);
  });
});

describe("310091 Dangerous Rapids", () => {
  lineShows("310091:A:1", "When Revealed: each player discards 1 random card", (effects) => {
    const { after } = explored(effects, RAPIDS, { seats: 2, play: [raft(15, 0), raft(15, 1)], hand: ["filler", "filler"] }, { answers: ["threat"] });
    expect(after.state.seats.map((seat) => seat.discard.length)).toEqual([1, 1]);
  });

  lineShows("310091:A:2", "after commit it may add its Threat until the end of the phase", (effects) => {
    const made = make({ play: [raft(15)], active: RAPIDS, staging: ["place"], deck: ["treachery"] }, effects);
    const threat = made.state.seats[0]!.threat;
    const after = quest(made, ["dh1", "dh2"], { answers: ["threat"] });
    // 4 Willpower against 2 (the location in staging) and 5: threat up by 3, no progress.
    expect([after.state.seats[0]!.threat - threat, card(after.state, RAPIDS).progress]).toEqual([3, 0]);
  });

  lineShows("310091:A:2", "or discards to a treachery and resolves its When Revealed", (effects) => {
    const made = make({ play: [raft(15)], active: RAPIDS, deck: ["f0", "f3", ROCKS, "treachery", "treachery"] }, effects);
    const after = quest(made, ["dh1", "dh2"], { answers: ["treachery", "raft"] });
    expect(tokens(after.state)).toBe(13);
    expect([zoneOf(after.state, "f3"), zoneOf(after.state, ROCKS)]).toEqual(["encounterDiscard", "encounterDiscard"]);
    expect(card(after.state, RAPIDS).progress).toBe(4);
  });
});

/** An attack of the first player's Silverlode Archer on an enemy engaged with the second, and a defence by the second player's Spearman against the first player's attacker. */
const ranged = (effects: Parameters<typeof make>[1], active: string) => {
  const made = make({ seats: 2, phase: "PlayerAttacks", play: [raft(15, 0), raft(15, 1), { code: ARCHER, seat: 0 }], engaged: [{ code: "f0", seat: 1 }], active, deck: ["treachery"] }, effects);
  return legalIntents(opened(made).state, made.ctx).some((intent) => intent.type === "DeclareAttackers");
};
const sentinel = (effects: Parameters<typeof make>[1], active: string) => {
  const made = make({ seats: 2, phase: "Encounter", play: [raft(15, 0), raft(15, 1), { code: SPEAR, seat: 1 }], engaged: [{ code: "f0", seat: 0 }], active, deck: ["treachery"] }, effects);
  let run = send(opened(made), { type: "DeclineEngage" }, made.ctx);
  run = on(made, run, (state) => state.window?.kind === "defense");
  try {
    send(run, { type: "DeclareDefender", defenderId: idOf(run.state, SPEAR) }, made.ctx);
    return true;
  } catch {
    return false;
  }
};

describe("310092 Narrow Gorge", () => {
  lineShows("310092:A:1", "while active no character has ranged or sentinel", (effects) => {
    expect([ranged(effects, GORGE), sentinel(effects, GORGE)]).toEqual([false, false]);
    expect([ranged(effects, DETOUR), sentinel(effects, DETOUR)]).toEqual([true, true]);
  });

  lineShows("310092:A:2", "When Revealed: each player exhausts a character or takes 3 damage among their own", (effects) => {
    const made = make({ seats: 2, play: [raft(15, 0), raft(15, 1)], active: { code: DETOUR, progress: 5 }, piles: { riverDeck: [GORGE] }, deck: ["treachery", "treachery", "treachery"] }, effects);
    const after = quest(made, ["dh1"], { answers: ["exhaust", "damage", "dh3", "dh3", "dh3"] });
    expect(activeCode(after.state)).toBe(GORGE);
    expect([damageOn(after.state, "dh1"), damageOn(after.state, "dh2"), damageOn(after.state, "dh3")]).toEqual([0, 0, 3]);
  });
});

/** Two heroes attack the enemy; its damage after. */
const hit = (effects: Parameters<typeof make>[1], enemy: string, layout: Extra) => {
  const made = make({ phase: "PlayerAttacks", play: [raft(15)], engaged: [enemy], deck: ["treachery"], ...layout }, effects);
  const start = opened(made);
  const sent = send(start, { type: "DeclareAttackers", enemyId: idOf(start.state, enemy), attackerIds: [made.hero, made.hero2] }, made.ctx);
  return damageOn(on(made, sent, (state) => state.window?.kind === "playerAttack" || state.phase !== "Combat").state, enemy);
};

describe("310093 Swampy Passage", () => {
  lineShows("310093:A:1", "while active Creature enemies take no damage; others do", (effects) => {
    expect(hit(effects, ADDER, { active: SWAMP })).toBe(0);
    // Attack 2 + 2 against Defense 0 destroys the Adder (4 hit points).
    const made = make({ phase: "PlayerAttacks", play: [raft(15)], engaged: [ADDER], active: DETOUR, deck: ["treachery"] }, effects);
    const sent = send(opened(made), { type: "DeclareAttackers", enemyId: idOf(made.state, ADDER), attackerIds: [made.hero, made.hero2] }, made.ctx);
    expect(zoneOf(on(made, sent, (state) => state.window?.kind === "playerAttack" || state.phase !== "Combat").state, ADDER)).toBe("encounterDiscard");
    expect(hit(effects, TORCH, { active: SWAMP })).toBe(2);
  });

  lineShows("310093:A:2", "When Revealed: discard to 1 Creature and add it to staging, with no surge", (effects) => {
    const { after } = explored(effects, SWAMP, { seats: 2, play: [raft(15, 0), raft(15, 1)], deck: ["treachery", "treachery", "f0", RATS, ADDER] });
    expect(inZone(after.state, "staging")).toContain(RATS);
    expect([zoneOf(after.state, ADDER), zoneOf(after.state, "f0")]).toEqual(["encounterDeck", "encounterDiscard"]);
  });
});

describe("310094 Tumultuous Waters", () => {
  lineShows("310094:A:1", "When Revealed: 1 encounter card is revealed, 1 with two players too", (effects) => {
    for (const seats of [1, 2] as const) {
      const { after } = explored(effects, TUMULT, { seats, play: [raft(15, 0), raft(15, 1)], deck: [...Array<string>(seats).fill("treachery"), TORCH, ADDER] });
      expect([zoneOf(after.state, TORCH), zoneOf(after.state, ADDER)]).toEqual(["staging", "encounterDeck"]);
    }
  });

  lineSpec("310094:A:2", "each character that commits takes 1 damage or -1 Willpower, its controller's choice", (effects) => {
    const made = make({ seats: 2, play: [raft(15, 0), raft(15, 1)], staging: [TUMULT], active: { code: DETOUR, progress: 0 }, deck: ["treachery", "treachery"] }, effects);
    const start = opened(made);
    const first = send(start, { type: "Commit", cardIds: [made.hero, made.hero2] }, made.ctx);
    const after = on(made, first, (state) => state.phase !== "Quest", { answers: ["damage", "willpower"] });
    expect([damageOn(after.state, "dh1") + damageOn(after.state, "dh2"), damageOn(after.state, "dh3")]).toEqual([1, 0]);
  });

  it("310094:A:2 -1 Willpower counts in this quest and ends with the phase", () => {
    const made = make({ play: [raft(15)], active: TUMULT, deck: ["treachery"] });
    const after = quest(made, ["dh1", "dh2"], { answers: ["willpower", "willpower"] });
    expect([card(after.state, TUMULT).progress, statOf(after.state, made.ctx.cards, "dh1", "willpower")]).toEqual([2, 2]);
  });
});

describe("310095 Unmapped Falls", () => {
  lineShows("310095:A:1", "while active the quest has siege: defense counts", (effects) => {
    // Beorn: 1 Willpower, 3 Defense.
    const made = make({ play: [raft(15), BEORN], active: FALLS, deck: ["treachery"] }, effects);
    expect(card(quest(made, [BEORN]).state, FALLS).progress).toBe(3);
    const off = make({ play: [raft(15), BEORN], active: WHITE, deck: ["treachery"] }, effects);
    expect(card(quest(off, [BEORN]).state, WHITE).progress).toBe(1);
  });

  lineShows("310095:A:2", "When Revealed: each player discards an ally, Item or Mount of theirs; never a hero", (effects) => {
    const { made, after } = explored(effects, FALLS, { seats: 2, play: [raft(15, 0), raft(15, 1), { code: "ally", seat: 0 }, { code: SCOUT, seat: 1 }] });
    expect(activeCode(after.state)).toBe(FALLS);
    expect([zoneOf(after.state, "ally"), zoneOf(after.state, SCOUT)]).toEqual(["discard", "discard"]);
    expect([zoneOf(after.state, "dh1"), zoneOf(after.state, "dh3"), made.state.seats.length]).toEqual(["heroes", "heroes", 2]);
  });

  it("310095:A:2 an Item alone is discarded; with nothing, nothing", () => {
    const item = explored(undefined, FALLS, { attached: [{ code: "01041", to: "dh1" }] });
    expect(zoneOf(item.after.state, "01041")).toBe("discard");
    const none = explored(undefined, FALLS);
    expect([activeCode(none.after.state), none.after.state.lost]).toEqual([FALLS, false]);
  });
});

describe("310096 White Water", () => {
  lineShows("310096:A:1", "When Revealed: 1 token off each Raft", (effects) => {
    const { after } = explored(effects, WHITE, { seats: 2, play: [raft(9, 0), raft(5, 1)] });
    expect([tokens(after.state, 0), tokens(after.state, 1)]).toEqual([8, 4]);
  });

  lineShows("310096:A:2", "at the beginning of the quest phase 1 token off each Raft, in staging or active", (effects) => {
    for (const layout of [{ active: WHITE }, { staging: [WHITE] }]) {
      const made = make({ seats: 2, phase: "Planning", play: [raft(9, 0), raft(5, 1)], deck: ["treachery"], ...layout }, effects);
      const after = on(made, opened(made), (state) => state.phase === "Quest" && state.window?.kind === "pass");
      expect([tokens(after.state, 0), tokens(after.state, 1)]).toEqual([8, 4]);
    }
  });
});


describe("exploring away from the quest", () => {
  it("310108:B:3 a River location explored in the staging area counts for the stage", () => {
    // Northern Tracker: after he commits, 1 progress on each location in the staging area. White Water needs 5.
    const made = make({ play: [raft(15), "01045"], staging: [{ code: WHITE, progress: 4 }], victory: [SHORES, GORGE], active: { code: DETOUR, progress: 0 }, deck: ["treachery", "treachery", "treachery", "treachery"] });
    const after = quest(made, ["01045"], { use: ["01045:response:1"] });
    expect([zoneOf(after.state, WHITE), after.state.cards[after.state.questStage!]!.code]).toEqual(["victory", "310109"]);
    expect(activeCode(after.state)).toBe(DETOUR);
  });

  it("310103:A:1 progress a player card puts on the current quest goes on Sandbank before the active location", () => {
    // Legolas: after he participates in an attack that destroys an enemy, 2 progress on the current quest.
    const made = make({ phase: "PlayerAttacks", play: [raft(15)], heroes: ["01005"], staging: ["310103"], engaged: [{ code: "f0", seat: 0, damage: 2 }], active: { code: WHITE, progress: 0 }, deck: ["treachery"] });
    const sent = send(opened(made), { type: "DeclareAttackers", enemyId: opened(made).state.seats[0]!.engaged[0]!, attackerIds: [idOf(made.state, "01005"), made.hero] }, made.ctx);
    const after = on(made, sent, (state) => state.window?.kind === "playerAttack", { use: ["01005:response:1"] });
    expect([card(after.state, "310103").progress, card(after.state, WHITE).progress]).toEqual([2, 0]);
  });

  it("310103:A:1 two Sandbanks: the first player picks the one that takes the progress", () => {
    const made = make({ play: [raft(15), BEORN], active: { code: DETOUR, progress: 0 }, staging: [{ code: "310103", progress: 4 }, "310103"], deck: ["treachery", "treachery"] });
    // Battle: Attack 2 + 2 + 3 against Threat 6 is 1 progress.
    const after = quest(made, ["dh1", "dh2", BEORN], { pick: (state) => (state.window?.kind === "choose" ? state.window.options.at(-1)! : "") });
    const banks = idsOf(after.state, "310103").map((id) => [after.state.cards[id]!.progress, after.state.cards[id]!.zone]);
    expect(banks.filter(([progress]) => progress === 1).length + banks.filter(([, zone]) => zone === "encounterDiscard").length).toBe(1);
    expect(card(after.state, DETOUR).progress).toBe(0);
  });
});

describe("Drogo committed to the quest", () => {
  it("310086:A:1 flipped while committed, he is in the staging area and no longer committed", () => {
    const made = make({ play: [raft(15), "310086"], active: { code: DETOUR, progress: 5 }, piles: { riverDeck: [WHITE] }, deck: ["treachery", "treachery"] });
    const after = quest(made, ["dh1", "310086"], { use: ["310086:response:1"] });
    expect([card(after.state, "310086").zone, card(after.state, "310086").committed, card(after.state, "310086").exhausted]).toEqual(["staging", false, true]);
  });
});
