// Rules: alep.multiple-stages, alep.west-and-east, alep.moves-west-or-east, alep.revealing-the-siege-of-erebor, alep.abandoning-a-main-quest, rr.forced, rr.response (data/rules/entries.json).
// An audit sample of The Siege of Erebor (502xxx; data/printed/alep-standalone-scenarios.json): each printed line is tested from its printed words and the rule spans, then run again without its records.
import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import type { ScenarioState } from "../../../rules/engine/reduce.ts";
import { answer, endRound, resolve, reveal, travel } from "../../../../test/harness/card-spec.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { fightEnemy, legalIntents, legalTargets, send, start, type Layout } from "../../../../test/harness/scene-kit.ts";
import { pickOf } from "../../../../test/scenarios/the-siege-of-erebor/lines-kit.ts";
import { DALE, EASTERN, STAGES, EREBOR, RIVERLANDS, damageOn, exploredByQuest, fight, one, play, revealAfter, stagingCodes, stat, table } from "./audit-kit.ts";

describe("502012 to 502014 enemies", () => {
  lineSpec("502012:A:1", "Forced: after an enemy with another name enters this stage's staging area, Rhûn Vanguard moves west", (effects) => {
    // Dale Besieger is revealed into Dale's staging area, where the Vanguard waits: the Vanguard moves to Erebor.
    const done = play({ phase: "Encounter", siege: { at: [EREBOR, EREBOR], staging: { [DALE]: ["502012"] } } }, [reveal("502010")], effects);
    expect(stagingCodes(done.run.state, EREBOR)).toContain("502012");
    expect(stagingCodes(done.run.state, DALE)).toEqual(["502010"]);
    // An enemy that enters another stage's staging area does not move it.
    const elsewhere = play({ phase: "Encounter", siege: { at: [EREBOR, EREBOR], staging: { [DALE]: ["502012"] } } }, [reveal("502011")], effects);
    expect(stagingCodes(elsewhere.run.state, DALE)).toEqual(["502012"]);
  });
  lineSpec("502013:A:1", "Forced: after Wainriders enters a staging area, deal 1 damage to the main quest", (effects) => {
    const done = play({ phase: "Encounter", siege: { at: [EREBOR, EREBOR] } }, [reveal("502013")], effects);
    expect(stagingCodes(done.run.state, EASTERN)).toContain("502013");
    expect(damageOn(done.run.state, EASTERN)).toBe(1);
    expect(damageOn(done.run.state, EREBOR)).toBe(0);
  });
  lineSpec("502013:A:2", "Forced: at the end of the round, if Wainriders is in a staging area, it moves west", (effects) => {
    const done = play({ phase: "Combat", siege: { at: [EREBOR, EREBOR], staging: { [EASTERN]: ["502013"] } } }, [endRound], effects);
    expect(stagingCodes(done.run.state, RIVERLANDS)).toEqual(["502013"]);
    expect(stagingCodes(done.run.state, EASTERN)).toEqual([]);
  });
  it("502013:A:2 does not move an engaged Wainriders", () => {
    const done = play({ phase: "Combat", siege: { at: [EASTERN, EASTERN] }, engaged: [{ code: "502013", seat: 0 }] }, [endRound]);
    expect(one(done.run.state, "502013").zone).toBe("engaged");
  });
  lineSpec("502014:A:1", "X is the stage number of the main quest: Threat, Attack and Defense of Rhûn Rearguard", (effects) => {
    const inDale = table({ siege: { at: [EREBOR, EREBOR], staging: { [DALE]: ["502014"] } } }, effects);
    const id = one(inDale.state, "502014").id;
    expect([stat(inDale, id, "threat"), stat(inDale, id, "attack"), stat(inDale, id, "defense")]).toEqual([4, 4, 4]);
    const east = table({ siege: { at: [EREBOR, EREBOR], staging: { [EASTERN]: ["502014"] } } }, effects);
    expect(stat(east, one(east.state, "502014").id, "attack")).toBe(2);
    // Engaged with a player: the stage of that player.
    const engaged = table({ siege: { at: [EREBOR, EREBOR] }, engaged: [{ code: "502014", seat: 0 }] }, effects);
    expect(stat(engaged, one(engaged.state, "502014").id, "defense")).toBe(5);
  });
});

describe("502019 to 502021 locations", () => {
  lineSpec("502019:A:1", "Forced: at the end of the round deal 1 damage to City Walls; then at 3 damage discard it and deal 2 damage to Dale", (effects) => {
    const done = play({ phase: "Combat", siege: { at: [EREBOR, EREBOR], staging: { [DALE]: [{ code: "502019", damage: 2 }] } } }, [endRound], effects);
    expect(one(done.run.state, "502019").zone).toBe("encounterDiscard");
    expect(damageOn(done.run.state, DALE)).toBe(2);
    const early = play({ phase: "Combat", siege: { at: [EREBOR, EREBOR], staging: { [DALE]: ["502019"] } } }, [endRound], effects);
    expect(one(early.run.state, "502019").damage).toBe(1);
    expect(one(early.run.state, "502019").zone).toBe("staging");
    expect(damageOn(early.run.state, DALE)).toBe(0);
  });
  lineSpec("502020:A:1", "Forced: at the end of the round deal 1 damage to The Eastern Defenses", (effects) => {
    // The Camp lies in Erebor's staging area: the damage still goes to The Eastern Defenses.
    const done = play({ phase: "Combat", siege: { at: [EREBOR, EREBOR], staging: { [EREBOR]: ["502020"] } } }, [endRound], effects);
    expect(damageOn(done.run.state, EASTERN)).toBe(1);
    expect(damageOn(done.run.state, EREBOR)).toBe(0);
  });
  lineSpec("502021:A:1", "When Revealed: deal 1 damage to The Riverlands, 1 more for each other copy in its staging area", (effects) => {
    const alone = play({ phase: "Encounter", siege: { at: [EREBOR, EREBOR] } }, [reveal("502021")], effects);
    expect(damageOn(alone.run.state, RIVERLANDS)).toBe(1);
    const twin = play({ phase: "Encounter", siege: { at: [EREBOR, EREBOR], staging: { [RIVERLANDS]: ["502021", "502021"] } } }, [reveal("502021")], effects);
    expect(damageOn(twin.run.state, RIVERLANDS)).toBe(3);
  });
});

describe("502029 to 502033 treacheries", () => {
  lineSpec("502029:A:1", "When Revealed: deal 3 damage among main quests in play, spread as evenly as possible, at least 1 to the eastmost", (effects) => {
    // Three main quests in play: one damage each.
    const three = play({ phase: "Encounter", siege: { at: [DALE, DALE], gone: [EREBOR] } }, [reveal("502029")], effects);
    expect([DALE, RIVERLANDS, EASTERN].map((stage) => damageOn(three.run.state, stage))).toEqual([1, 1, 1]);
    // Four main quests: 3 damage, none takes 2, the eastmost takes 1.
    const four = play({ phase: "Encounter", siege: { at: [EREBOR, EREBOR] } }, [reveal("502029")], effects);
    const taken = [EREBOR, DALE, RIVERLANDS, EASTERN].map((stage) => damageOn(four.run.state, stage));
    expect(taken.reduce((sum, value) => sum + value, 0)).toBe(3);
    expect(Math.max(...taken)).toBe(1);
    expect(taken[EASTERN]).toBe(1);
  });
  lineSpec("502031:A:2", "When Revealed: each player chooses: 1 damage to each exhausted character, or 1 damage to your stage's main quest", (effects) => {
    // Seat 0 is at Dale and damages its main quest; seat 1 is at Erebor and damages its exhausted hero.
    const layout: Layout = { phase: "Encounter", seats: 2, exhaustedCards: ["dh3"], siege: { at: [DALE, EREBOR] } };
    const done = play(layout, [reveal("502031"), answer("quest"), answer("exhausted")], effects);
    const state = done.run.state;
    expect(damageOn(state, DALE)).toBe(1);
    expect(damageOn(state, EREBOR)).toBe(0);
    expect(one(state, "dh3").damage).toBe(1);
    expect(one(state, "dh1").damage).toBe(0);
  });
  lineSpec("502032:A:2", "When Revealed: attach Focused Onslaught to the eastmost main quest without a copy attached", (effects) => {
    const done = play({ phase: "Encounter", siege: { at: [EREBOR, EREBOR] } }, [reveal("502032"), reveal("502032")], effects);
    const state = done.run.state;
    const hosts = Object.values(state.cards).filter((card) => card.code === "502032").map((card) => state.cards[card.host!]?.code);
    expect(hosts.sort()).toEqual(["502002", "502003"]);
  });
  lineSpec("502032:A:1", "Forced: at the end of the round deal 1 damage to the attached quest", (effects) => {
    const done = play({ phase: "Combat", siege: { at: [EREBOR, EREBOR] }, attached: [{ code: "502032", to: "502002", encounter: true }] }, [endRound], effects);
    expect(damageOn(done.run.state, EASTERN)).toBe(1);
    expect(damageOn(done.run.state, RIVERLANDS)).toBe(0);
  });
  lineSpec("502033:A:1", "When Revealed: if Erebor is the only main quest, all enemies get -2 Attack and -2 Defense until the end of the round", (effects) => {
    const done = play({ phase: "Encounter", siege: { at: [EREBOR, EREBOR], gone: [DALE, RIVERLANDS, EASTERN], staging: { [EREBOR]: ["502011"] } } }, [reveal("502033")], effects);
    const made = { state: done.run.state, ctx: done.table.ctx } as ReturnType<typeof table>;
    const id = one(done.run.state, "502011").id;
    expect(stat(made, id, "attack")).toBe(5);
    expect(stat(made, id, "defense")).toBe(0);
    expect(done.run.state.seats[0]!.threat).toBe(28);
  });
  lineSpec("502033:A:1", "When Revealed: otherwise News from the South gains doomed 2 and surge", (effects) => {
    const done = play({ phase: "Encounter", seats: 2, siege: { at: [EREBOR, DALE] }, deck: ["502011", "f0"] }, [reveal("502033")], effects);
    expect(done.run.state.seats.map((seat) => seat.threat)).toEqual([30, 30]);
    // Surge: the next encounter card is revealed too.
    expect(one(done.run.state, "502011").zone).toBe("staging");
  });
});

describe("502017 to 502027 locations", () => {
  lineSpec("502017:A:2", "Response: after Esgaroth is explored as the active location, add it to the victory display; then The Riverlands cannot take damage until the next round", (effects) => {
    const { made, run } = exploredByQuest({ siege: { at: [RIVERLANDS, RIVERLANDS], active: { [RIVERLANDS]: "502017" } } }, "502017", effects);
    expect(one(run.state, "502017").zone).toBe("victory");
    // The River Running would deal 1 damage to The Riverlands.
    expect(damageOn(revealAfter(made, run, "502021"), RIVERLANDS)).toBe(0);
    const open = play({ phase: "Encounter", siege: { at: [EREBOR, EREBOR] } }, [reveal("502021")], effects);
    expect(damageOn(open.run.state, RIVERLANDS)).toBe(1);
  });
  lineSpec("502018:A:2", "Response: when Ravenhill is explored as the active location, add it to the victory display and heal 1 damage from each main quest", (effects) => {
    const { run } = exploredByQuest({ siege: { at: [EREBOR, EREBOR], damage: { 0: 2, 1: 2, 2: 2, 3: 2 }, active: { [EREBOR]: "502018" } } }, "502018", effects);
    expect(one(run.state, "502018").zone).toBe("victory");
    expect([0, 1, 2, 3].map((stage) => damageOn(run.state, stage))).toEqual([1, 1, 1, 1]);
  });
  lineSpec("502024:A:1", "Response: after City Gates is explored, 1 player at this stage may spend 1 resource to place a token on Dale; the next damage to Dale is 1 less", (effects) => {
    const { made, run } = exploredByQuest({ heroResources: 1, siege: { at: [DALE, DALE], active: { [DALE]: "502024" } } }, "502024", effects, 2);
    // City Streets deals 1 damage to Dale when revealed: the token takes it.
    expect(damageOn(revealAfter(made, run, "502025"), DALE)).toBe(0);
    // The token is used up: the next damage lands.
    expect(damageOn(revealAfter(made, { ...run, state: revealAfter(made, run, "502025") }, "502025"), DALE)).toBe(1);
  });
  lineSpec("502026:A:1", "Response: when Treasure Hoard is explored as the active location, attach it to Erebor", (effects) => {
    const { run } = exploredByQuest({ siege: { at: [EREBOR, EREBOR], active: { [EREBOR]: "502026" } } }, "502026", effects);
    const hoard = one(run.state, "502026");
    expect(hoard.host && run.state.cards[hoard.host]?.code).toBe("502005");
  });
});

describe("combat lines", () => {
  const heroDamage = (state: ScenarioState): number => state.seats[0]!.heroes.reduce((sum, id) => sum + (state.cards[id]?.damage ?? 0), 0);
  lineSpec("502015:A:1", "Forced: after Balchoth Avenger attacks and damages a character, it moves west", (effects) => {
    // At Dale: the Avenger's attack of 4 against Defense 2 leaves 2 damage on the defending hero, then it chooses to move west.
    const fought = fight("f0", "502015", { siege: { at: [DALE, DALE] } }, effects, pickOf("west"));
    expect(fought.run.state.cards[fought.made.hero]!.damage).toBe(2);
    expect(stagingCodes(fought.run.state, EREBOR)).toContain("502015");
    expect(one(fought.run.state, "502015").zone).toBe("staging");
  });
  lineSpec("502016:A:3", "Shadow: deal X damage among characters you control, X the stage number of the main quest", (effects) => {
    // The defending player is at Dale (stage 4): 4 damage among the characters, on top of the 1 damage of the attack the heroes defend... the defender stops it.
    const fought = fight("502016", "f0", { siege: { at: [DALE, DALE] } }, effects);
    expect(heroDamage(fought.run.state)).toBe(4);
  });
  it("502018:A:3 Shadow: choose a main quest and heal 1 damage from it", () => {
    const layout: Layout = { siege: { at: [DALE, DALE], damage: { [EASTERN]: 3 } } };
    const eastern = one(table(layout).state, "502002").id;
    const fought = fight("502018", "f0", layout, EFFECTS, pickOf(eastern));
    expect(damageOn(fought.run.state, EASTERN)).toBe(2);
  });
  lineSpec("502027:A:2", "Shadow: deal 2 damage to the attacking enemy", (effects) => {
    const fought = fight("502027", "f3", { siege: { at: [EREBOR, EREBOR] } }, effects);
    expect(one(fought.run.state, "f3").damage).toBe(2);
  });
});

describe("502022 to 502030 more cards", () => {
  lineSpec("502028:A:1", "When Revealed: discard cards until an enemy is discarded; add that enemy to Erebor's or Dale's staging area", (effects) => {
    // The treachery is discarded first; the Easterling Archer (marked for the eastmost stage) goes where the first player chooses.
    const dale = play({ phase: "Encounter", siege: { at: [EREBOR, EREBOR] }, deck: ["treachery", "502016"] }, [reveal("502028"), answer("dale")], effects);
    expect(stagingCodes(dale.run.state, DALE)).toEqual(["502016"]);
    const erebor = play({ phase: "Encounter", siege: { at: [EREBOR, EREBOR] }, deck: ["treachery", "502016"] }, [reveal("502028"), answer("erebor")], effects);
    expect(stagingCodes(erebor.run.state, EREBOR)).toEqual(["502016"]);
    expect(stagingCodes(erebor.run.state, EASTERN)).toEqual([]);
  });
  lineSpec("502030:A:1", "When Revealed: reveal the discarded enemy; then the enemy with the lowest engagement cost in each staging area moves west", (effects) => {
    // Dale holds the Besieger (40) and the Avenger (29); The Eastern Defenses holds the Rearguard alone. The Besieger of Erebor is revealed first.
    const layout: Layout = { phase: "Encounter", siege: { at: [EREBOR, EREBOR], staging: { [DALE]: ["502010", "502015"], [EASTERN]: ["502014"] } }, deck: ["502011"] };
    const done = play(layout, [reveal("502030")], effects);
    expect(stagingCodes(done.run.state, EREBOR).sort()).toEqual(["502011", "502015"]);
    expect(stagingCodes(done.run.state, DALE)).toEqual(["502010"]);
    expect(stagingCodes(done.run.state, RIVERLANDS)).toEqual(["502014"]);
    expect(stagingCodes(done.run.state, EASTERN)).toEqual([]);
  });
  lineSpec("502022:A:1", "Travel: choose a main quest and deal 1 damage to it", (effects) => {
    const done = play({ phase: "Travel", siege: { at: [EREBOR, EREBOR], staging: { [EREBOR]: ["502022"] } } }, [travel("502022"), answer(one(table({ siege: { at: [EREBOR, EREBOR] } }).state, "502003").id)], effects);
    expect(one(done.run.state, "502022").zone).toBe("activeLocation");
    expect([EREBOR, DALE, RIVERLANDS, EASTERN].map((stage) => damageOn(done.run.state, stage))).toEqual([0, 0, 1, 0]);
  });
  lineSpec("502027:A:1", "Counts as an attachment with: during the combat phase, characters at this stage get +1 Attack and +1 Defense", (effects) => {
    const armed = table({ seats: 2, phase: "Combat", siege: { at: [EREBOR, DALE] }, attached: [{ code: "502027", to: "502005", encounter: true }] }, effects);
    expect([stat(armed, armed.hero, "attack"), stat(armed, armed.hero, "defense")]).toEqual([3, 3]);
    expect([stat(armed, armed.seat1Hero!, "attack"), stat(armed, armed.seat1Hero!, "defense")]).toEqual([2, 2]);
    const quiet = table({ phase: "Quest", siege: { at: [EREBOR, EREBOR] }, attached: [{ code: "502027", to: "502005", encounter: true }] }, effects);
    expect(stat(quiet, quiet.hero, "attack")).toBe(2);
  });
});

describe("stages in play, moves and shadows", () => {
  lineSpec("502006:A:1", "the eastmost main quest is the eastmost one still in play", (effects) => {
    const done = play({ phase: "Combat", siege: { at: [EREBOR, EREBOR], north: 0, gone: [EASTERN], staging: { [RIVERLANDS]: ["f0"] } } }, [endRound], effects);
    const state = done.run.state;
    expect([EREBOR, DALE, RIVERLANDS].map((stage) => damageOn(state, stage))).toEqual([0, 0, 3]);
    expect(one(state, "502006").progress).toBe(1);
  });
  lineSpec("502013:A:2", "Wainriders moves west to the nearest staging area still in play", (effects) => {
    const done = play({ phase: "Combat", siege: { at: [EREBOR, EREBOR], gone: [RIVERLANDS], staging: { [EASTERN]: ["502013"] } } }, [endRound], effects);
    expect(stagingCodes(done.run.state, DALE)).toEqual(["502013"]);
  });
  lineSpec("502017:A:1", "Travel: reveal 1 encounter card", (effects) => {
    const done = play({ phase: "Travel", deck: ["502010"], siege: { at: [RIVERLANDS, RIVERLANDS], staging: { [RIVERLANDS]: ["502017"] } } }, [travel("502017")], effects);
    expect(one(done.run.state, "502010").zone).toBe("staging");
  });
  lineSpec("502021:A:2", "Travel: discard 1 random card from the hand of each player at this stage", (effects) => {
    // Seat 0 is at The Riverlands and travels; seat 1 is at Erebor and keeps its hand.
    const done = play({ phase: "Travel", seats: 2, hand: ["filler", "filler"], siege: { at: [RIVERLANDS, EREBOR], staging: { [RIVERLANDS]: ["502021"] } } }, [travel("502021")], effects);
    expect(done.run.state.seats.map((seat) => seat.hand.length)).toEqual([1, 2]);
  });
  lineSpec("502012:A:2", "Shadow: either engage Rhûn Vanguard or add it to the eastmost staging area", (effects) => {
    const engaged = fight("502012", "f0", { siege: { at: [DALE, DALE] } }, effects, pickOf("engage"));
    expect(one(engaged.run.state, "502012").zone).toBe("engaged");
    const east = fight("502012", "f0", { siege: { at: [DALE, DALE] } }, effects, pickOf("east"));
    expect(stagingCodes(east.run.state, EASTERN)).toEqual(["502012"]);
  });
  lineSpec("502019:A:2", "Shadow: either deal 1 damage to the main quest or the attacking enemy gets +2 Attack", (effects) => {
    // The attacker f0 has Attack 1 against the defending hero's Defense 2: with +2 Attack the hero takes 1.
    const boosted = fight("502019", "f0", { siege: { at: [DALE, DALE] } }, effects, pickOf("attack"));
    expect(boosted.run.state.cards[boosted.made.hero]!.damage).toBe(1);
    expect(damageOn(boosted.run.state, DALE)).toBe(0);
    const quest1 = fight("502019", "f0", { siege: { at: [DALE, DALE] } }, effects, pickOf("damage"));
    expect(damageOn(quest1.run.state, DALE)).toBe(1);
    expect(quest1.run.state.cards[quest1.made.hero]!.damage).toBe(0);
  });
  lineSpec("502021:A:3", "Shadow: deal 1 damage to the eastmost main quest", (effects) => {
    const fought = fight("502021", "f0", { siege: { at: [DALE, DALE], gone: [EASTERN] } }, effects);
    expect(damageOn(fought.run.state, RIVERLANDS)).toBe(1);
  });
  // The choice is the after-attack frame's: it opens once the first attack's damage is dealt, and the additional attack is the enemy's, made against the seat that defended.
  const strikes = (steps: readonly { kind: string }[]): number => steps.filter((step) => step.kind === "strike").length;
  it("502028:A:2 Shadow: the choice opens only after the first attack's damage", () => {
    let pendingAtChoice: boolean | null = null;
    const fought = fight("502028", "f3", { siege: { at: [DALE, DALE] } }, EFFECTS, (state) => {
      if (state.window?.kind === "choose" && state.window.options.includes("west")) pendingAtChoice = state.pendingAttack != null;
      return pickOf("west")(state);
    });
    // The attack has ended when the choice opens, and its one strike resolved before it.
    expect(pendingAtChoice).toBe(false);
    expect(strikes(fought.run.steps)).toBe(1);
    expect(stagingCodes(fought.run.state, EREBOR)).toEqual(["f3"]);
  });
  it("502028:A:2 Shadow: after this attack, the attacking enemy moves west", () => {
    const fought = fight("502028", "f3", { siege: { at: [DALE, DALE] } }, EFFECTS, pickOf("west"));
    expect(stagingCodes(fought.run.state, EREBOR)).toEqual(["f3"]);
    expect(strikes(fought.run.steps)).toBe(1);
  });
  it("502028:A:2 at Dale the defending player may choose the additional attack instead, and the enemy stays at Dale", () => {
    const fought = fight("502028", "f3", { siege: { at: [DALE, DALE] } }, EFFECTS, pickOf("attack"));
    expect(strikes(fought.run.steps)).toBe(2);
    expect(stagingCodes(fought.run.state, EREBOR)).toEqual([]);
  });
  it("502028:A:2 at Erebor, with no stage to its west, the additional attack is made without a question", () => {
    const asked: (readonly string[])[] = [];
    const fought = fight("502028", "f3", { siege: { at: [EREBOR, EREBOR] } }, EFFECTS, (state) => {
      if (state.window?.kind === "choose") asked.push(state.window.options);
      return pickOf("west")(state);
    });
    expect(asked.flat()).not.toContain("west");
    expect(asked.flat()).not.toContain("attack");
    expect(stagingCodes(fought.run.state, EREBOR)).toEqual([]);
    expect(strikes(fought.run.steps)).toBe(2);
  });
  it("502028:A:2 with two players, seat 1 defends and seat 1 chooses", () => {
    let chooser = -1;
    const pick = (state: ScenarioState): string => {
      if (state.window?.kind === "choose" && state.window.options.includes("attack")) chooser = state.window.seat;
      return pickOf("attack")(state);
    };
    const fought = fightEnemy((made: Layout) => table(made, EFFECTS), "502028", "f3", { stages: STAGES, seats: 2, engaged: [{ code: "f3", seat: 1 }], siege: { at: [EREBOR, DALE] } } as Layout, { undefended: true, pick, defender: (made) => made.state.seats[1]!.heroes[0]! });
    expect(chooser).toBe(1);
    expect(strikes(fought.run.steps)).toBe(2);
  });
  lineSpec("502023:A:1", "Forced: after another location enters this stage's staging area, deal 1 damage to The Riverlands; a player at this stage may discard an ally to cancel", (effects) => {
    const base: Layout = { phase: "Encounter", siege: { at: [RIVERLANDS, RIVERLANDS], staging: { [RIVERLANDS]: ["502023"] } } };
    const kept = play(base, [reveal("502021")], effects);
    expect(damageOn(kept.run.state, RIVERLANDS)).toBe(2);
    const canceled = play({ ...base, play: ["ally"] }, [reveal("502021"), answer("cancel")], effects);
    expect(damageOn(canceled.run.state, RIVERLANDS)).toBe(1);
    expect(one(canceled.run.state, "ally").zone).toBe("discard");
    // The ally of a player at another stage cannot cancel it.
    const away = play({ phase: "Encounter", seats: 2, play: [{ code: "ally", seat: 0 }], siege: { at: [EREBOR, RIVERLANDS], staging: { [RIVERLANDS]: ["502023"] } } }, [reveal("502021")], effects);
    expect(damageOn(away.run.state, RIVERLANDS)).toBe(2);
    expect(one(away.run.state, "ally").zone).toBe("play");
  });
});

describe("when revealed and shadow lines", () => {
  lineSpec("502002:A:1", "When Revealed: put Hold the North and Eastern Assault into play in their own area", (effects) => {
    const done = play({ setAside: ["502006", "502007"], siege: { at: [EREBOR, EREBOR] } }, [resolve("502002", "whenRevealed")], effects);
    expect(one(done.run.state, "502006").zone).toBe("modeCard");
    expect(one(done.run.state, "502007").zone).toBe("modeCard");
    expect(one(done.run.state, "502007").face).not.toBe("B");
  });
  lineSpec("502003:A:1", "When Revealed: make 1 copy of The Desolation of Smaug this stage's active location", (effects) => {
    const done = play({ setAside: ["502023"], siege: { at: [EREBOR, EREBOR] } }, [resolve("502003", "whenRevealed")], effects);
    expect(done.run.state.siege!.stages[RIVERLANDS]!.active).toBe(one(done.run.state, "502023").id);
    expect(one(done.run.state, "502023").zone).toBe("activeLocation");
  });
  lineSpec("502004:A:1", "When Revealed: with 1 player add 1 Iron Hills Reinforcements to this stage's staging area", (effects) => {
    const solo = play({ setAside: ["502008"], siege: { at: [EREBOR, EREBOR] } }, [resolve("502004", "whenRevealed")], effects);
    expect(stagingCodes(solo.run.state, DALE)).toEqual(["502008"]);
    const pair = play({ seats: 2, setAside: ["502008"], siege: { at: [EREBOR, EREBOR] } }, [resolve("502004", "whenRevealed")], effects);
    expect(stagingCodes(pair.run.state, DALE)).toEqual([]);
  });
  lineSpec("502005:A:1", "When Revealed: with 1 or 2 players add 1 Iron Hills Reinforcements to this stage's staging area", (effects) => {
    const pair = play({ seats: 2, setAside: ["502008"], siege: { at: [EREBOR, EREBOR] } }, [resolve("502005", "whenRevealed")], effects);
    expect(stagingCodes(pair.run.state, EREBOR)).toEqual(["502008"]);
  });
  lineSpec("502029:A:2", "Shadow: deal 1 damage to the main quest", (effects) => {
    const fought = fight("502029", "f0", { siege: { at: [DALE, DALE] } }, effects);
    expect(damageOn(fought.run.state, DALE)).toBe(1);
    expect(damageOn(fought.run.state, EASTERN)).toBe(0);
  });
  lineSpec("502023:A:2", "Shadow: deal 1 damage to either the defending character or the main quest", (effects) => {
    const quest1 = fight("502023", "f0", { siege: { at: [DALE, DALE] } }, effects, pickOf("quest"));
    expect(damageOn(quest1.run.state, DALE)).toBe(1);
    expect(damageOn(quest1.run.state, RIVERLANDS)).toBe(0);
  });
  lineSpec("502030:A:2", "Shadow: if there are no enemies in the eastmost staging area, reveal an encounter card", (effects) => {
    const revealed = fight("502030", "f0", { siege: { at: [DALE, DALE] }, deck: ["502030", "502010"] }, effects);
    expect(stagingCodes(revealed.run.state, DALE)).toEqual(["502010"]);
    const guarded = fight("502030", "f0", { siege: { at: [DALE, DALE], staging: { [EASTERN]: ["f0"] } }, deck: ["502030", "502010"] }, effects);
    expect(stagingCodes(guarded.run.state, DALE)).toEqual([]);
  });
  lineSpec("502032:A:3", "Shadow: resolve this card's when revealed effect", (effects) => {
    const fought = fight("502032", "f0", { siege: { at: [DALE, DALE] } }, effects);
    const onslaught = one(fought.run.state, "502032");
    expect(onslaught.host && fought.run.state.cards[onslaught.host]?.code).toBe("502002");
  });
});

describe("502016 Easterling Archer", () => {
  // The Archer waits in Dale's staging area (stage 4): seat 0 is at Dale, seat 1 at Erebor. The table passes the encounter phase to the archery of the combat phase.
  const toArchery = (effects: readonly Effect[], archerAt: number) => {
    const made = table({ seats: 2, phase: "Encounter", siege: { at: [DALE, EREBOR], staging: { [archerAt]: ["502016"] } } }, effects);
    let run = start(made.state);
    for (let guard = 0; guard < 12 && run.state.window?.kind !== "archery" && run.state.phase !== "Combat"; guard += 1) {
      const pass = legalIntents(run.state, made.ctx).find((intent) => intent.type === "Pass" || intent.type === "DeclineEngage");
      if (!pass) break;
      run = send(run, pass, made.ctx);
    }
    return { made, run };
  };
  lineSpec("502016:A:1", "Archery X, assigned to characters at this stage: X is the stage number of the main quest", (effects) => {
    const { made, run } = toArchery(effects, DALE);
    const window = run.state.window;
    expect(window?.kind).toBe("archery");
    expect(window?.kind === "archery" ? window.total : 0).toBe(4);
    // The 4 damage goes to the characters of the player at Dale, none to the player at Erebor.
    expect([...legalTargets(run.state, { type: "Distribute" }, made.ctx)].sort()).toEqual([made.hero, made.hero2].sort());
    const done = send(run, { type: "Distribute", assignments: [{ cardId: made.hero, amount: 4 }] }, made.ctx);
    expect(done.state.cards[made.hero]!.damage).toBe(4);
    expect(done.state.cards[made.seat1Hero!]!.damage).toBe(0);
    expect(done.state.window?.kind === "archery" && done.state.window.seat === 1).toBe(false);
  });
});
