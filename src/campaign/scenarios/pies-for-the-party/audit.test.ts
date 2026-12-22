import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { answering, attachTargetCodes, drive, engagedCodes, fight, fightEnemy, finish, idOf, idsOf, opened, revealFromTop, run, send, statOf, tableFromLayout, zoneOf, type Layout, type LayoutTable, type Run } from "../../../../test/harness/scene-kit.ts";

const [BERRY, COTTAGE, MINCE, MUTTON, PORK] = ["307053", "307055", "307052", "307056", "307054"];
const [TREE, ROAD, RASCALS, TOOK, BURGLAR, HANKERING, MARKET, PROTECTOR, TOLL, STAGE_1] = ["307049", "307050", "307051", "307057", "307058", "307059", "307060", "307061", "307062", "307097"];
// Core player cards: Veteran Axehand (Willpower 0, Attack 2, Defense 1), Northern Tracker (printed hit points 3), Citadel Plate and Dwarven Axe (restricted).
const [VET, TRACKER, PLATE, DWARF_AXE] = ["01028", "01045", "01040", "01041"];

const make = (layout: Layout, effects: readonly Effect[] = EFFECTS): LayoutTable => tableFromLayout("pies-for-the-party", { timeCounters: 5, ...layout }, { effects, extra: [VET, TRACKER, PLATE, DWARF_AXE] });

const food = (state: LayoutTable["state"], code: string): number => state.cards[idOf(state, code)]!.resources;

/** The card revealed from the top of the encounter deck, its choices answered. */
const revealed = (made: LayoutTable, code: string, pick?: Parameters<typeof finish>[2]) => finish({ state: revealFromTop(made.state, made.ctx, code, []).state, steps: [] }, made.ctx, pick).state;

/** The quest phase with these characters committed, until the phase ends. */
function quest(made: LayoutTable, commit: readonly string[], pick?: Parameters<typeof finish>[2]): Run {
  const start = opened(made);
  const sent = send(start, commit.length ? { type: "Commit", cardIds: commit.map((code) => idOf(start.state, code)) } : { type: "Pass" }, made.ctx);
  return drive(made, sent, (state) => state.phase !== "Quest", pick);
}

/** The attack that is under way, or about to be, fought to its end; with no defender named it is undefended. */
function fought(made: LayoutTable, from: Run, options: { defender?: string; pick?: Parameters<typeof finish>[2] } = {}): Run {
  let seen = from.state.pendingAttack != null;
  return fight(made, from, (state) => {
    seen ||= state.pendingAttack != null;
    return seen && state.pendingAttack == null && state.window?.kind !== "choose";
  }, { ...(options.defender ? { defender: options.defender } : {}), ...(options.pick ? { choose: options.pick } : {}) });
}

const attack = (effects: readonly Effect[], shadow: string, enemy: string, layout: Layout, options: Parameters<typeof fightEnemy>[4] = {}) => fightEnemy((asked: Layout) => make(asked, effects), shadow, enemy, layout, options);

/** The players' attack of these characters on the engaged enemy. */
function strike(effects: readonly Effect[], enemy: string, layout: Layout, attackers: readonly string[]) {
  const made = make({ phase: "PlayerAttacks", engaged: [enemy], ...layout }, effects);
  const start = opened(made);
  const sent = send(start, { type: "DeclareAttackers", enemyId: idOf(start.state, enemy), attackerIds: attackers.map((code) => idOf(start.state, code)) }, made.ctx);
  return drive(made, sent, (state) => state.window?.kind === "playerAttack" || state.phase !== "Combat").state;
}

// Audit of the printed lines of Pies for the Party's own cards (307049 to 307062) and its stages, from data/printed/fell-summer.json and docs/scenarios/fell-summer/pies-for-the-party.md.

const threat = (state: { seats: readonly { threat: number }[] }, seat = 0): number => state.seats[seat]!.threat;
const mine = (code: string, resources = 5, seat = 0) => ({ code, seat, resources });

describe("307049 The Party Tree", () => {
  lineSpec("307049:A:1", "cannot leave play: the discard of a staging card does not offer it", (effects) => {
    const made = make({ stage: STAGE_1, staging: [TREE, "f3"], play: [mine(COTTAGE)], deck: ["f0"] }, effects);
    const after = quest(made, [], answering(TREE).pick);
    expect(zoneOf(after.state, TREE)).toBe("staging");
    expect(zoneOf(after.state, "f3")).toBe("encounterDiscard");
  });

  lineSpec("307049:A:2", "Hungry enemies engage a player of any threat; others do not", (effects) => {
    const made = make({ phase: "Encounter", active: TREE, staging: [BURGLAR, RASCALS, TOOK], threat: [1, 1], seats: 2 }, effects);
    const now = drive(made, send(opened(made), { type: "DeclineEngage" }, made.ctx), (state) => state.phase === "Combat");
    const engaged = [...engagedCodes(now.state, 0), ...engagedCodes(now.state, 1)].sort();
    expect(engaged).toEqual([RASCALS, BURGLAR].sort());
    expect(zoneOf(now.state, TOOK)).toBe("staging");
  });
});

describe("307050 The East Road", () => {
  lineSpec("307050:A:1", "gets +1 Threat for each other copy in play, the active one included", (effects) => {
    const one = make({ staging: [ROAD] }, effects);
    expect(statOf(one.state, one.ctx.cards, ROAD, "threat")).toBe(2);
    const three = make({ staging: [ROAD, ROAD], active: ROAD }, effects);
    for (const id of idsOf(three.state, ROAD)) expect(statOf({ ...three.state, cards: { [id]: three.state.cards[id]!, ...three.state.cards } }, three.ctx.cards, ROAD, "threat")).toBe(4);
  });

  const travelled = (effects: readonly Effect[], flag: boolean) => {
    const made = make({ seats: 2, firstPlayer: 1, phase: "Travel", staging: [ROAD], engaged: [{ code: RASCALS, seat: 0 }, { code: RASCALS, seat: 1 }, { code: TOOK, seat: 1 }], play: [mine(COTTAGE, 5, 0), mine(MINCE, 5, 1)], deck: ["f0", "f0", "f0"] }, effects);
    const state = flag ? run(made, made.state, { verb: "ModifyStat", stat: "piesNoRoadTravel", amount: 1, until: "endOfRound", target: "table" }) : made.state;
    const attackers: string[] = [];
    let now = send(opened(made, state), { type: "Travel", locationId: idOf(state, ROAD) }, made.ctx);
    for (let i = 0; i < 40; i += 1) {
      if (now.state.window?.kind === "defense") {
        attackers.push(`${now.state.window.seat}:${now.state.cards[now.state.pendingAttack!.enemyId]!.code}`);
        now = send(now, { type: "Undefended", heroId: now.state.seats[now.state.window.seat]!.heroes[0]! }, made.ctx);
      } else if (now.state.window?.kind === "choose") now = send(now, { type: "Choose", optionId: now.state.window.options[0]! }, made.ctx);
      else if (now.state.pendingAttack != null) now = send(now, { type: "Pass" }, made.ctx);
      else break;
    }
    return { state: now.state, attackers };
  };

  lineSpec("307050:A:2", "Travel: only the Hungry enemies engaged with the first player attack", (effects) => {
    const { state, attackers } = travelled(effects, false);
    expect(zoneOf(state, ROAD)).toBe("activeLocation");
    expect(attackers).toEqual([`1:${RASCALS}`]);
    expect([food(state, COTTAGE), food(state, MINCE)]).toEqual([5, 4]);
  });

  lineSpec("307050:A:3", "Shadow on a Hungry enemy: it makes an additional attack", (effects) => {
    const done = attack(effects, ROAD, RASCALS, { play: [mine(COTTAGE)], deck: [ROAD, "f0", "f0"] }, { undefended: true });
    expect(food(done.run.state, COTTAGE)).toBe(3);
    expect(done.run.state.cards[done.made.hero]!.damage).toBe(0);
  });

  lineSpec("307050:A:3", "Shadow on an enemy that is not Hungry: +2 Attack, and one attack only", (effects) => {
    const done = attack(effects, ROAD, TOOK, { play: [mine(COTTAGE)] });
    // Attack 1 + 2 against Defense 2.
    expect(done.run.state.cards[done.made.hero]!.damage).toBe(1);
  });
});

describe("307051 Westfarthing Rascals", () => {
  lineSpec("307051:A:2", "an undefended attack takes 1 token in place of the damage", (effects) => {
    const done = attack(effects, "f0", RASCALS, { play: [mine(COTTAGE)] }, { undefended: true });
    expect(food(done.run.state, COTTAGE)).toBe(4);
    expect(done.run.state.cards[done.made.hero]!.damage).toBe(0);
  });

  lineSpec("307051:A:2", "an ally that would be damaged is not; the token goes", (effects) => {
    const done = attack(effects, "f0", RASCALS, { play: [mine(COTTAGE), "ally"] }, { defender: (made) => idOf(made.state, "ally") });
    expect(done.run.state.cards[idOf(done.run.state, "ally")]!.damage).toBe(0);
    expect(food(done.run.state, COTTAGE)).toBe(4);
  });

  it("307051:A:2 an attack the defense stops would deal no damage: no token", () => {
    const done = attack(EFFECTS, "f0", RASCALS, { play: [mine(COTTAGE)] });
    expect(food(done.run.state, COTTAGE)).toBe(5);
  });

  it("307051:A:2 the Food of the engaged player pays, not the first player's", () => {
    const made = make({ seats: 2, phase: "Encounter", engaged: [{ code: RASCALS, seat: 1 }], play: [mine(COTTAGE, 5, 0), mine(MINCE, 5, 1)], deck: ["f0", "f0"] });
    const now = fought(made, send(opened(made), { type: "DeclineEngage" }, made.ctx));
    expect([food(now.state, COTTAGE), food(now.state, MINCE)]).toEqual([5, 4]);
  });

  it("307051:A:2 the last token taken this way eliminates the player, and the Food goes to the encounter discard pile", () => {
    const made = make({ seats: 2, phase: "Encounter", engaged: [{ code: RASCALS, seat: 0 }], play: [mine(COTTAGE, 1, 0), mine(MINCE, 5, 1)], deck: ["f0", "f0"] });
    const now = fought(made, send(opened(made), { type: "DeclineEngage" }, made.ctx));
    expect(now.state.seats[0]!.eliminated).toBe(true);
    expect(now.state.lost).toBe(false);
    expect(zoneOf(now.state, COTTAGE)).toBe("encounterDiscard");
    expect(zoneOf(now.state, RASCALS)).toBe("staging");
    expect(food(now.state, MINCE)).toBe(5);
  });
});

// A token leaves the Food by a real effect: East Road Toll with no resources on a hero.
const tolled = (effects: readonly Effect[], code: string, layout: Parameters<typeof make>[0] = {}, pick?: Parameters<typeof revealed>[2], tokens = 5) => revealed(make({ play: [mine(code, tokens)], deck: ["f0"], hand: ["filler", "filler"], deckOf: Array.from({ length: 10 }, () => "filler"), ...layout }, effects), TOLL, pick);

describe("307052 to 307056 the Food objectives", () => {
  lineSpec("307052:A:1", "Mince Pies: a token discarded exhausts one character of its controller, the player's choice", (effects) => {
    const made = make({ seats: 2, play: [mine(MINCE, 5, 1), mine(COTTAGE, 5, 0)], heroResources: 0 }, effects);
    const choices = answering("food", "food", "dh3");
    const state = revealed(made, TOLL, choices.pick);
    expect(food(state, MINCE)).toBe(4);
    expect(state.cards[idOf(state, "dh3")]!.exhausted).toBe(true);
    expect([state.cards[made.hero]!.exhausted, state.cards[made.hero2]!.exhausted]).toEqual([false, false]);
  });

  it("307052:A:1 with no ready character the token is still discarded", () => {
    const state = tolled(EFFECTS, MINCE, { exhaustedCards: ["dh1", "dh2"] });
    expect(food(state, MINCE)).toBe(4);
  });

  lineSpec("307052:A:2", "Mince Pies: the last token eliminates its controller", (effects) => {
    expect(tolled(effects, MINCE, {}, undefined, 1).seats[0]!.eliminated).toBe(true);
  });

  lineSpec("307053:A:1", "Berry Pies: a token discarded discards one card from hand", (effects) => {
    const state = tolled(effects, BERRY);
    expect(state.seats[0]!.hand).toHaveLength(1);
    expect(state.seats[0]!.discard).toHaveLength(1);
  });

  it("307053:A:1 an empty hand: nothing but the token", () => {
    const state = tolled(EFFECTS, BERRY, { hand: [] });
    expect([food(state, BERRY), state.seats[0]!.eliminated]).toEqual([4, false]);
  });

  lineSpec("307053:A:2", "Berry Pies: the last token eliminates its controller", (effects) => {
    expect(tolled(effects, BERRY, {}, undefined, 1).seats[0]!.eliminated).toBe(true);
  });

  lineSpec("307054:A:1", "Pork Pies: 2 damage distributed among the characters of its controller", (effects) => {
    const state = tolled(effects, PORK, {}, answering("dh1", "dh2").pick);
    expect([state.cards[idOf(state, "dh1")]!.damage, state.cards[idOf(state, "dh2")]!.damage]).toEqual([1, 1]);
  });

  it("307054:A:1 the damage that destroys the last heroes eliminates the player", () => {
    const made = make({ play: [mine(PORK)] });
    const hurt = { ...made.state, cards: { ...made.state.cards, [made.hero]: { ...made.state.cards[made.hero]!, damage: 5 }, [made.hero2]: { ...made.state.cards[made.hero2]!, damage: 5 } } };
    const dead = revealed({ ...made, state: hurt }, TOLL, answering("dh1", "dh2").pick);
    expect([dead.seats[0]!.eliminated, dead.lost]).toEqual([true, true]);
  });

  lineSpec("307054:A:2", "Pork Pies: the last token eliminates its controller", (effects) => {
    expect(tolled(effects, PORK, {}, undefined, 1).seats[0]!.eliminated).toBe(true);
  });

  lineSpec("307055:A:1", "Cottage Pies: a token discarded raises its controller's threat by 3", (effects) => {
    expect(threat(tolled(effects, COTTAGE))).toBe(31);
  });

  it("307055:A:1 the raise to 50 eliminates", () => {
    expect(tolled(EFFECTS, COTTAGE, { threat: [47, 28] }).seats[0]!.eliminated).toBe(true);
    expect(tolled(EFFECTS, COTTAGE, { threat: [46, 28] }).seats[0]!.eliminated).toBe(false);
  });

  lineSpec("307055:A:2", "Cottage Pies: the last token eliminates its controller", (effects) => {
    expect(tolled(effects, COTTAGE, {}, undefined, 1).seats[0]!.eliminated).toBe(true);
  });

  lineSpec("307056:A:1", "Mutton Pies: a token discarded removes the top 8 cards of the deck from the game", (effects) => {
    const state = tolled(effects, MUTTON);
    expect(state.seats[0]!.deck).toHaveLength(2);
    expect(Object.values(state.cards).filter((card) => card.zone === "removed")).toHaveLength(8);
  });

  it("307056:A:1 a deck of 3 cards: all 3 go, the player stays", () => {
    const state = tolled(EFFECTS, MUTTON, { deckOf: ["filler", "filler", "filler"] });
    expect([state.seats[0]!.deck.length, state.seats[0]!.eliminated]).toEqual([0, false]);
  });

  lineSpec("307056:A:2", "Mutton Pies: the last token eliminates its controller", (effects) => {
    expect(tolled(effects, MUTTON, {}, undefined, 1).seats[0]!.eliminated).toBe(true);
  });
});

describe("307057 Tattling Took", () => {
  lineSpec("307057:A:1", "attackers use Willpower, not Attack", (effects) => {
    // Willpower 2 (hero) + 0 (Veteran Axehand, Attack 2), against Defense 1.
    const after = strike(effects, TOOK, { play: [VET] }, ["dh1", VET]);
    expect(after.cards[idOf(after, TOOK)]!.damage).toBe(1);
  });

  const engage = (effects: readonly Effect[]) => {
    const made = make({ seats: 2, phase: "Encounter", staging: [TOOK], play: [mine(COTTAGE, 5, 0), mine(MINCE, 3, 1)] }, effects);
    let now = send(opened(made), { type: "DeclineEngage" }, made.ctx);
    now = send(now, { type: "Engage", enemyId: idOf(now.state, TOOK) }, made.ctx);
    return now.state;
  };
  lineSpec("307057:A:2", "the player who optionally engages raises their threat by their own tokens", (effects) => {
    const state = engage(effects);
    expect([threat(state, 0), threat(state, 1)]).toEqual([28, 31]);
  });

  it("307057:A:2 an engagement check raises nothing", () => {
    const made = make({ phase: "Encounter", staging: [TOOK], threat: [45, 28], play: [mine(COTTAGE)] });
    const now = send(opened(made), { type: "DeclineEngage" }, made.ctx);
    expect(engagedCodes(now.state)).toEqual([TOOK]);
    expect(threat(now.state)).toBe(45);
  });

  lineSpec("307057:A:3", "Shadow: discard 1 token", (effects) => {
    const done = attack(effects, TOOK, "f0", { play: [mine(COTTAGE)] }, { pick: answering("food").pick });
    expect([food(done.run.state, COTTAGE), threat(done.run.state)]).toEqual([4, 31]);
  });

  lineSpec("307057:A:3", "Shadow: or raise threat by 5", (effects) => {
    const done = attack(effects, TOOK, "f0", { play: [mine(COTTAGE)] }, { pick: answering("threat").pick });
    expect([food(done.run.state, COTTAGE), threat(done.run.state)]).toEqual([5, 33]);
  });

  it("307057:A:3 the last token eliminates the defending player mid-attack; the game goes on", () => {
    const made = make({ seats: 2, phase: "Encounter", engaged: [{ code: "f0", seat: 0 }], play: [mine(COTTAGE, 1, 0), mine(MINCE, 5, 1)], deck: [TOOK, "f0", "f0"] });
    const now = fought(made, send(opened(made), { type: "DeclineEngage" }, made.ctx), { pick: answering("food").pick });
    expect([now.state.seats[0]!.eliminated, now.state.lost, now.state.pendingAttack]).toEqual([true, false, null]);
    expect(zoneOf(now.state, "f0")).not.toBe("removed");
    expect(now.state.cards[made.seat1Hero!]!.damage).toBe(0);
    expect(food(now.state, MINCE)).toBe(5);
  });
});

const combatEnds = (made: ReturnType<typeof make>) => {
  let now = opened(made);
  for (let i = 0; i < 20 && now.state.phase === "Combat"; i += 1) now = send(now, now.state.window?.kind === "playerAttack" ? { type: "DeclineAttack" } : { type: "Pass" }, made.ctx);
  return now.state;
};

describe("307058 Bywater Burglar", () => {
  lineSpec("307058:A:1", "attackers use Defense, not Attack", (effects) => {
    // Defense 2 (hero) + 1 (Veteran Axehand), against Defense 1.
    const after = strike(effects, BURGLAR, { play: [VET] }, ["dh1", VET]);
    expect(after.cards[idOf(after, BURGLAR)]!.damage).toBe(2);
  });

  lineSpec("307058:A:2", "the end of the combat phase takes 1 token from the engaged player only, once", (effects) => {
    const state = combatEnds(make({ seats: 2, phase: "PlayerAttacks", engaged: [{ code: BURGLAR, seat: 1 }], play: [mine(COTTAGE, 5, 0), mine(MINCE, 5, 1)] }, effects));
    expect([food(state, COTTAGE), food(state, MINCE)]).toEqual([5, 4]);
  });

  it("307058:A:2 two engaged Burglars take 2; one in the staging area takes none", () => {
    const state = combatEnds(make({ phase: "PlayerAttacks", engaged: [BURGLAR, BURGLAR], staging: [BURGLAR], play: [mine(COTTAGE)] }));
    expect(food(state, COTTAGE)).toBe(3);
  });

  lineSpec("307058:A:3", "Shadow: discard an attachment you control instead of a token", (effects) => {
    const done = attack(effects, BURGLAR, "f0", { play: [mine(COTTAGE)], attached: [{ code: PLATE, to: "dh2" }] }, { pick: answering("attachment", PLATE).pick });
    expect(zoneOf(done.run.state, PLATE)).toBe("discard");
    expect(food(done.run.state, COTTAGE)).toBe(5);
  });

  lineSpec("307058:A:3", "Shadow with no attachment: the token goes", (effects) => {
    const done = attack(effects, BURGLAR, "f0", { play: [mine(COTTAGE)] });
    expect(food(done.run.state, COTTAGE)).toBe(4);
  });
});

const hankered = (effects: readonly Effect[], layout: Parameters<typeof make>[0], options: Parameters<typeof fought>[2] = {}) => {
  const made = make({ phase: "Quest", deck: ["f0", "f0", "f0"], play: [mine(COTTAGE, 5, 0)], ...layout }, effects);
  const steps: Parameters<typeof revealFromTop>[3] = [];
  const shown = revealFromTop(made.state, made.ctx, HANKERING, steps);
  return { made, ...fought(made, { state: shown.state, steps }, options) };
};

describe("307059 Hankering Hobbit", () => {
  lineSpec("307059:A:1", "attackers use printed hit points, damage not taken off", (effects) => {
    // A damaged Northern Tracker: printed hit points 3, Attack 2, against Defense 2.
    const after = strike(effects, HANKERING, { play: [{ code: TRACKER, damage: 2 }] }, [TRACKER]);
    expect(after.cards[idOf(after, HANKERING)]!.damage).toBe(1);
  });

  lineSpec("307059:A:2", "the immediate attack against the first player that deals damage takes that player's token and discards the Hobbit", (effects) => {
    const { state } = hankered(effects, { seats: 2, firstPlayer: 1, play: [mine(COTTAGE, 5, 0), mine(MINCE, 5, 1)] });
    expect([food(state, COTTAGE), food(state, MINCE)]).toEqual([5, 4]);
    expect(state.cards[idOf(state, "dh3")]!.damage).toBe(3);
    expect(zoneOf(state, HANKERING)).toBe("encounterDiscard");
  });

  it("307059:A:2 an attack that deals no damage: no token, the Hobbit stays in the staging area", () => {
    const { state } = hankered(EFFECTS, { modified: [{ code: "dh1", from: "dh2", stats: [["defense", 3]] }] }, { defender: "dh1" });
    expect([food(state, COTTAGE), zoneOf(state, HANKERING)]).toEqual([5, "staging"]);
  });

  it("307059:A:2 an East Road shadow: the damaging first attack discards the Hobbit, so one token only", () => {
    const { state } = hankered(EFFECTS, { deck: [ROAD, "f0", "f0"] });
    expect([food(state, COTTAGE), zoneOf(state, HANKERING)]).toEqual([4, "encounterDiscard"]);
  });

  it("307059:A:2 the last token eliminates the first player", () => {
    const { state } = hankered(EFFECTS, { seats: 2, play: [mine(COTTAGE, 1, 0), mine(MINCE, 5, 1)] });
    expect([state.seats[0]!.eliminated, state.lost, food(state, MINCE), state.pendingAttack]).toEqual([true, false, 5, null]);
  });
});

describe("307060 Waymeet Market", () => {
  it("307060:A:1 Surge: a second card is revealed", () => {
    const state = revealed(make({ deck: ["f0"] }), MARKET);
    expect([zoneOf(state, MARKET), zoneOf(state, "f0")]).toEqual(["staging", "staging"]);
  });

  const explore = (effects: readonly Effect[], layout: Parameters<typeof make>[0], choose: string) => {
    const made = make({ stage: STAGE_1, active: { code: MARKET, progress: 3 }, deck: ["f0", "f0"], ...layout }, effects);
    return quest(made, ["dh1", "dh2"], answering(choose).pick).state;
  };
  const two = { seats: 2 as const, play: [mine(COTTAGE, 3, 0), mine(MINCE, 5, 1)] };

  lineSpec("307060:A:2", "explored: two players exchange their Food objectives, tokens staying on each", (effects) => {
    const state = explore(effects, two, "pair:0:1");
    expect([state.cards[idOf(state, COTTAGE)]!.controller, food(state, COTTAGE), state.cards[idOf(state, MINCE)]!.controller, food(state, MINCE)]).toEqual([1, 3, 0, 5]);
  });

  it("307060:A:2 the players may keep their own", () => {
    const state = explore(EFFECTS, two, "none");
    expect([state.cards[idOf(state, COTTAGE)]!.controller, state.cards[idOf(state, MINCE)]!.controller]).toEqual([0, 1]);
  });

  lineSpec("307060:A:2", "one player: a random set-aside Food objective takes all the tokens", (effects) => {
    const state = explore(effects, { play: [mine(COTTAGE, 3)], setAside: [PORK] }, "swap");
    expect([zoneOf(state, COTTAGE), food(state, COTTAGE), zoneOf(state, PORK), food(state, PORK)]).toEqual(["setAside", 0, "play", 3]);
  });

  it("307060:A:2 discarded from the staging area, not explored: no exchange", () => {
    const made = make({ stage: STAGE_1, staging: [MARKET], setAside: [PORK], play: [mine(COTTAGE, 3)], deck: ["f0"] });
    const after = quest(made, [], answering("swap").pick).state;
    expect([zoneOf(after, MARKET), zoneOf(after, COTTAGE), zoneOf(after, PORK)]).toEqual(["encounterDiscard", "play", "setAside"]);
  });
});

describe("307061 Protector of the Pies", () => {
  const worn = { code: PROTECTOR, to: "dh1", encounter: true as const };

  lineSpec("307061:A:1", "the hero takes 1 damage in place of the discard, and Protector is discarded", (effects) => {
    const state = tolled(effects, COTTAGE, { attached: [worn] });
    expect([food(state, COTTAGE), threat(state), state.cards[idOf(state, "dh1")]!.damage, zoneOf(state, PROTECTOR)]).toEqual([5, 28, 1, "encounterDiscard"]);
  });

  lineSpec("307061:A:1", "the hero cannot have restricted attachments", (effects) => {
    const made = make({ phase: "Planning", attached: [worn], hand: [DWARF_AXE], heroResources: 3 }, effects);
    expect(attachTargetCodes(made, DWARF_AXE)).toEqual(["dh2"]);
  });

  it("307061:A:1 it shields its own player only", () => {
    const made = make({ seats: 2, play: [mine(COTTAGE, 5, 0), mine(MINCE, 5, 1)], attached: [{ ...worn, to: "dh3" }] });
    const state = revealed(made, TOLL, answering("food", "food").pick);
    expect([food(state, COTTAGE), food(state, MINCE), state.cards[idOf(state, "dh3")]!.damage]).toEqual([4, 5, 1]);
  });

  it("307061:A:1 the damage that destroys the hero still saves the token", () => {
    const made = make({ play: [mine(COTTAGE, 1)], attached: [worn], deck: ["f0"] });
    const hurt = { ...made.state, cards: { ...made.state.cards, [made.hero]: { ...made.state.cards[made.hero]!, damage: 5 } } };
    const state = revealed({ ...made, state: hurt }, TOLL);
    expect([food(state, COTTAGE), state.seats[0]!.eliminated, zoneOf(state, PROTECTOR)]).toEqual([1, false, "encounterDiscard"]);
  });

  lineSpec("307061:A:2", "attaches to the hero with the most restricted attachments and they are discarded", (effects) => {
    const made = make({ seats: 2, attached: [{ code: DWARF_AXE, to: "dh1" }, { code: PLATE, to: "dh3" }, { code: DWARF_AXE, to: "dh3" }] }, effects);
    const state = revealed(made, PROTECTOR);
    expect(state.cards[idOf(state, PROTECTOR)]!.host).toBe(idOf(state, "dh3"));
    expect(state.cards[made.seat1Hero!]!.attachments).toEqual([idOf(state, PROTECTOR)]);
    expect(state.cards[made.hero]!.attachments).toHaveLength(1);
  });

  lineSpec("307061:A:2", "with no restricted attachment anywhere the first player chooses among all heroes", (effects) => {
    const made = make({ seats: 2, firstPlayer: 1 }, effects);
    const choices = answering("dh2");
    const state = revealed(made, PROTECTOR, choices.pick);
    expect(choices.asked[0]).toHaveLength(3);
    expect(state.cards[idOf(state, PROTECTOR)]!.host).toBe(made.hero2);
  });
});

describe("307062 East Road Toll", () => {
  lineSpec("307062:A:1", "each player takes 1 token from a hero or their Food; heroes are a choice", (effects) => {
    const made = make({ seats: 2, heroResources: 2, play: [mine(COTTAGE, 5, 0), mine(MINCE, 5, 1)] }, effects);
    const state = revealed(made, TOLL, answering("hero", "dh2", "food").pick);
    expect([state.cards[made.hero2]!.resources, state.cards[made.hero]!.resources, food(state, COTTAGE), food(state, MINCE)]).toEqual([1, 2, 5, 4]);
  });

  lineSpec("307062:A:1", "the East Road's Travel effect is ignored this round", (effects) => {
    const made = make({ engaged: [RASCALS], staging: [ROAD, "f0"], play: [mine(COTTAGE)], deck: ["f0"] }, effects);
    const after = revealed(made, TOLL);
    const travel = opened(made, { ...after, phase: "Travel", boundaryPhase: "Travel", mode: "travel", window: { kind: "travel" } });
    const gone = send(travel, { type: "Travel", locationId: idOf(after, ROAD) }, made.ctx);
    expect([zoneOf(gone.state, ROAD), gone.state.pendingAttack]).toEqual(["activeLocation", null]);
  });

  it("307062:A:1 the first player eliminated by it: the second player still discards, and the Road is still ignored", () => {
    const made = make({ seats: 2, play: [mine(COTTAGE, 1, 0), mine(MINCE, 5, 1)] });
    const state = revealed(made, TOLL, answering("food", "food").pick);
    expect([state.seats[0]!.eliminated, food(state, MINCE)]).toEqual([true, 4]);
    expect(state.modifiers.some((one) => one.stat === "piesNoRoadTravel")).toBe(true);
  });

  lineSpec("307062:A:2", "Shadow: discard 1 token", (effects) => {
    const done = attack(effects, TOLL, "f0", { play: [mine(COTTAGE)] }, { pick: answering("food").pick });
    expect(food(done.run.state, COTTAGE)).toBe(4);
  });

  lineSpec("307062:A:2", "Shadow: or exhaust a character you control", (effects) => {
    const done = attack(effects, TOLL, "f0", { play: [mine(COTTAGE)] }, { pick: answering("exhaust", "dh2").pick });
    expect(done.during.cards[done.made.hero2]!.exhausted).toBe(true);
    expect(food(done.run.state, COTTAGE)).toBe(5);
  });

  it("307062:A:2 with no ready character the token must go", () => {
    const done = attack(EFFECTS, TOLL, "f0", { play: [mine(COTTAGE)], exhaustedCards: ["dh2"] }, { pick: answering("exhaust").pick });
    expect(food(done.run.state, COTTAGE)).toBe(4);
  });
});

