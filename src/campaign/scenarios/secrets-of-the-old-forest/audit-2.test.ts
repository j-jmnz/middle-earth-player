import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { updateCard } from "../../../rules/core/state.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { answering, drive, fight, fightEnemy, finish, idOf, legalIntents, opened, opening, revealFromTop, run, send, statOf, tableFromLayout, zoneOf, type Layout, type LayoutTable } from "../../../../test/harness/scene-kit.ts";

// Audit of the printed lines of Secrets of the Old Forest (307082 to 307090), from data/printed/fell-summer.json and docs/scenarios/fell-summer/secrets-of-the-old-forest.md.

const [POPLAR, WOODS, MAGGOT, WILLOW_OLD, WITHY, SEA, PINES, OAKS, CHOKE, NAMELESS, SCION, SWAY, SONG] = ["307080", "307081", "307082", "307083", "307084", "307085", "307086", "307087", "307088", "307089", "307090", "307093", "307094"];
const [STAGE_2, STAGE_3] = ["307104", "307105"];
const [VET, TRACKER, PLATE, AXE, EAGLE] = ["01028", "01045", "01040", "01041", "02053"];

const make = (layout: Layout, effects: readonly Effect[] = EFFECTS): LayoutTable => {
  const poplarPlaced = JSON.stringify(layout.active ?? "").includes(POPLAR);
  return tableFromLayout("secrets-of-the-old-forest", { setAside: poplarPlaced ? [] : [POPLAR], ...layout, staging: [WOODS, ...(layout.staging ?? [])] }, { effects, extra: [VET, TRACKER, PLATE, AXE, EAGLE] });
};

type State = LayoutTable["state"];
const card = (state: State, code: string) => state.cards[idOf(state, code)]!;
const discardOf = (state: State, seat = 0) => state.seats[seat]!.discard.map((id) => state.cards[id]!.code).sort();

/** The round goes on to its end from the combat phase; choices take the option `pick` names. */
function roundEnd(made: LayoutTable, pick?: (state: State) => string) {
  return drive(made, opened(made, { ...made.state, ...opening("Combat") }), (state) => state.round > made.state.round, pick).state;
}

/** The card is revealed from the top of the encounter deck by the first player. */
const revealed = (made: LayoutTable, code: string, pick?: (state: State) => string) => finish({ state: revealFromTop(opened(made).state, made.ctx, code, []).state, steps: [] }, made.ctx, pick).state;

const attack = (effects: readonly Effect[], shadow: string, enemy: string, layout: Layout, options: Parameters<typeof fightEnemy>[4] = {}) => fightEnemy((asked: Layout) => make(asked, effects), shadow, enemy, layout, options);

describe("307082 Farmer Maggot", () => {
  it("307082:A:1 Surge: the next encounter card is revealed", () => {
    const after = revealed(make({ deck: [NAMELESS] }), MAGGOT);
    expect(zoneOf(after, NAMELESS)).toBe("staging");
  });

  lineSpec("307082:A:2", "the first player controls him, and the token takes him along", (effects) => {
    const made = make({ seats: 2, firstPlayer: 1, staging: [MAGGOT] }, effects);
    const at = send(opened(made, { ...made.state, ...opening("Planning"), firstPlayer: 1 }), { type: "Pass" }, made.ctx).state;
    expect([card(at, MAGGOT).zone, card(at, MAGGOT).controller]).toEqual(["play", 1]);
    const next = roundEnd(made);
    expect([next.firstPlayer, card(next, MAGGOT).controller]).toEqual([0, 0]);
  });

  const heal = (effects: readonly Effect[], target: string) => {
    const made = make({ phase: "Planning", play: [{ code: MAGGOT, seat: 0 }, { code: EAGLE, seat: 0, damage: 2 }, { code: VET, seat: 0, damage: 1 }], exhaustedCards: [EAGLE, VET] }, effects);
    const start = opened(made);
    const trigger = legalIntents(start.state, made.ctx).find((intent) => intent.type === "Trigger" && intent.cardId === idOf(start.state, MAGGOT));
    const sent = send(start, trigger ? (trigger as Parameters<typeof send>[1]) : { type: "Trigger", cardId: idOf(start.state, MAGGOT), effectId: "307082:action:1" }, made.ctx);
    return finish(sent, made.ctx, answering(target).pick).state;
  };

  lineSpec("307082:A:3", "exhaust to heal 1 from a character; a Creature is readied", (effects) => {
    const after = heal(effects, EAGLE);
    expect([card(after, EAGLE).damage, card(after, EAGLE).exhausted, card(after, MAGGOT).exhausted]).toEqual([1, false, true]);
  });

  it("307082:A:3 a character that is no Creature stays exhausted", () => {
    const after = heal(EFFECTS, VET);
    expect([card(after, VET).damage, card(after, VET).exhausted]).toEqual([0, true]);
  });
});

/** Old Man Willow revealed with two players; each chooses the ally named. */
const willow = (effects: readonly Effect[], play: Layout["play"], layout: Layout = {}) => {
  const made = make({ seats: 2, play, ...layout }, effects);
  return { made, state: revealed(made, WILLOW_OLD, answering(VET, TRACKER).pick) };
};
const TWO_ALLIES: Layout["play"] = [{ code: VET, seat: 0, damage: 1 }, { code: TRACKER, seat: 1 }];
const heldByWillow = (state: State): string[] => Object.values(state.cards).filter((held) => held.host === idOf(state, WILLOW_OLD) && held.face === "down").map((held) => held.code).sort();

describe("307083 Old Man Willow", () => {
  lineSpec("307083:A:1", "each player attaches an ally they control facedown to him", (effects) => {
    const { state } = willow(effects, TWO_ALLIES);
    expect(heldByWillow(state)).toEqual([VET, TRACKER].sort());
  });

  it("307083:A:1 a player with no ally does nothing", () => {
    const made = make({ seats: 2, play: [{ code: TRACKER, seat: 1 }] });
    expect(heldByWillow(revealed(made, WILLOW_OLD))).toEqual([TRACKER]);
  });

  lineSpec("307083:A:1", "added to staging by Sea of Trees' Forced effect, he holds allies too", (effects) => {
    const done = attack(effects, "f0", SEA, { play: [{ code: VET, seat: 0 }], deck: ["f0", WILLOW_OLD] });
    expect(heldByWillow(done.run.state)).toEqual([VET]);
  });

  it("307083:A:1 added to staging by The Living Woods after an active location is explored, he holds an ally", () => {
    const made = make({ stage: STAGE_2, active: { code: SEA, progress: 4 }, play: [{ code: VET, seat: 0 }], deck: [WILLOW_OLD] });
    const start = opened(made, { ...made.state, ...opening("Quest") });
    let now = send(start, { type: "Commit", cardIds: [idOf(start.state, "dh1"), idOf(start.state, "dh2")] }, made.ctx);
    now = drive(made, now, (state) => state.phase !== "Quest");
    expect(heldByWillow(now.state)).toEqual([VET]);
  });

  it("307083:A:1 Farmer Maggot held by him does not come back to play while the token passes", () => {
    const made = make({ seats: 2, play: [{ code: MAGGOT, seat: 0 }] });
    const next = roundEnd({ ...made, state: revealed(made, WILLOW_OLD) });
    expect(heldByWillow(next)).toEqual([MAGGOT]);
  });

  it("307083:A:1 Farmer Maggot can be the ally he takes, and stays held", () => {
    const made = make({ play: [{ code: MAGGOT, seat: 0 }] });
    const state = revealed(made, WILLOW_OLD);
    expect(heldByWillow(state)).toEqual([MAGGOT]);
    expect(zoneOf(state, MAGGOT)).not.toBe("play");
  });

  /** Willow revealed holding the two allies, then given `progress` as earlier play would leave him. */
  const held = (effects: readonly Effect[], progress: number) => {
    const { made, state } = willow(effects, TWO_ALLIES);
    return { made, state: updateCard(state, idOf(state, WILLOW_OLD), { progress }) };
  };
  const at = (made: LayoutTable, state: State, phase: "Encounter" | "Travel") => opened(made, { ...state, ...opening(phase), firstPlayer: state.firstPlayer });
  const exploredByQuest = (effects: readonly Effect[]) => {
    const { made, state } = held(effects, 9);
    const start = at(made, state, "Travel");
    const travelled = send(start, { type: "Travel", locationId: idOf(start.state, WILLOW_OLD) }, made.ctx);
    let now = drive(made, travelled, (next) => next.round > start.state.round && next.window?.kind === "pass" && next.phase === "Quest");
    // Two players: the first player (the token has passed to the second seat) commits first.
    now = send(now, { type: "Commit", cardIds: [idOf(now.state, "dh3")] }, made.ctx);
    now = send(now, { type: "Pass" }, made.ctx);
    now = send(now, { type: "Commit", cardIds: [idOf(now.state, "dh1"), idOf(now.state, "dh2")] }, made.ctx);
    return drive(made, now, (next) => next.phase !== "Quest").state;
  };
  const exploredByDamage = (effects: readonly Effect[]) => {
    const { made, state } = held(effects, 8);
    const start = at(made, state, "Encounter");
    let now = send(start, { type: "Engage", enemyId: idOf(start.state, WILLOW_OLD) }, made.ctx);
    now = fight(made, now, (next) => next.window?.kind === "playerAttack");
    now = send(now, { type: "DeclareAttackers", enemyId: idOf(now.state, WILLOW_OLD), attackerIds: [idOf(now.state, "dh2")] }, made.ctx);
    return drive(made, now, (next) => next.window?.kind === "playerAttack" || next.phase !== "Combat").state;
  };
  const returned = (state: State) => [VET, TRACKER].map((code) => [card(state, code).zone, card(state, code).controller, card(state, code).exhausted]);

  lineSpec("307083:A:2", "explored as the active location, each player gets their own ally back, faceup and exhausted", (effects) => {
    const state = exploredByQuest(effects);
    expect(zoneOf(state, WILLOW_OLD)).not.toBe("activeLocation");
    // The quest phase that explored him: the allies are still exhausted.
    expect(returned(state)).toEqual([["play", 0, true], ["play", 1, true]]);
    expect(card(state, VET).damage).toBe(0);
  });

  lineSpec("307083:A:2", "explored by damage while engaged, the allies come back", (effects) => {
    const state = exploredByDamage(effects);
    expect(zoneOf(state, WILLOW_OLD)).toBe("victory");
    expect([card(state, VET).zone, card(state, TRACKER).zone]).toEqual(["play", "play"]);
  });

  it("307083:A:2 leaving play unexplored, the allies go to their owners' discard piles", () => {
    const { made, state } = held(EFFECTS, 0);
    const gone = run(made, state, { verb: "MoveEncounterCard", card: "self", to: "discard" }, { sourceId: idOf(state, WILLOW_OLD) });
    expect(zoneOf(gone, WILLOW_OLD)).toBe("encounterDiscard");
    expect([discardOf(gone, 0), discardOf(gone, 1)]).toEqual([[VET], [TRACKER]]);
  });

  it("307083:A:2 Farmer Maggot held by him returns to the first player when he is explored", () => {
    const made = make({ play: [{ code: MAGGOT, seat: 0 }] });
    const state = revealed(made, WILLOW_OLD);
    const full = updateCard(state, idOf(state, WILLOW_OLD), { progress: 9 });
    const start = at(made, full, "Travel");
    let now = send(start, { type: "Travel", locationId: idOf(start.state, WILLOW_OLD) }, made.ctx);
    now = drive(made, now, (next) => next.round > start.state.round && next.window?.kind === "pass" && next.phase === "Quest");
    now = send(now, { type: "Commit", cardIds: [idOf(now.state, "dh1"), idOf(now.state, "dh2")] }, made.ctx);
    const after = drive(made, now, (next) => next.phase !== "Quest").state;
    expect([card(after, MAGGOT).zone, card(after, MAGGOT).controller]).toEqual(["play", 0]);
  });

  lineSpec("307083:A:3", "Shadow: the defending player discards an ally they control, not another player's", (effects) => {
    const done = attack(effects, WILLOW_OLD, SEA, { seats: 2, play: [{ code: TRACKER, seat: 1 }, { code: VET, seat: 0 }] });
    expect([zoneOf(done.run.state, VET), zoneOf(done.run.state, TRACKER)]).toEqual(["discard", "play"]);
  });
});

describe("307084 Withywindle Valley", () => {
  lineSpec("307084:A:1", "at the end of the round in staging, each player raises threat by 1 more", (effects) => {
    const after = roundEnd(make({ seats: 2, staging: [WITHY] }, effects));
    expect(after.seats.map((seat) => seat.threat)).toEqual([30, 30]);
  });

  it("307084:A:1 nothing while it is engaged or active", () => {
    expect(roundEnd(make({ seats: 2, active: WITHY })).seats.map((seat) => seat.threat)).toEqual([29, 29]);
  });

  lineSpec("307084:A:2", "when it attacks, only the defending player raises threat by 1", (effects) => {
    const done = attack(effects, "f0", WITHY, { seats: 2 });
    expect(done.during.seats.map((seat) => seat.threat)).toEqual([29, 28]);
  });
});

describe("307085 Sea of Trees", () => {
  lineSpec("307085:A:1", "each player discards 1 resource from a hero they control", (effects) => {
    const after = roundEnd(make({ seats: 2, staging: [SEA], heroResources: 2 }, effects));
    const pools = (seat: number) => after.seats[seat]!.heroes.reduce((sum, id) => sum + after.cards[id]!.resources, 0);
    const without = roundEnd(make({ seats: 2, heroResources: 2 }, effects));
    const plain = (seat: number) => without.seats[seat]!.heroes.reduce((sum, id) => sum + without.cards[id]!.resources, 0);
    expect([plain(0) - pools(0), plain(1) - pools(1)]).toEqual([1, 1]);
  });

  lineSpec("307085:A:2", "attacking with 1 Per Player locations in staging: the top card, a location, joins the staging area", (effects) => {
    const done = attack(effects, "f0", SEA, { seats: 2, staging: [WITHY, CHOKE], deck: ["f0", PINES, OAKS] });
    expect([zoneOf(done.run.state, PINES), zoneOf(done.run.state, OAKS)]).toEqual(["staging", "encounterDeck"]);
  });

  lineSpec("307085:A:2", "a card that is no location is only discarded", (effects) => {
    const done = attack(effects, "f0", SEA, { deck: ["f0", SWAY, PINES] });
    expect([zoneOf(done.run.state, SWAY), zoneOf(done.run.state, PINES)]).toEqual(["encounterDiscard", "encounterDeck"]);
  });

  it("307085:A:2 with more locations than players in staging, nothing is discarded", () => {
    const done = attack(EFFECTS, "f0", SEA, { staging: [WITHY, CHOKE], deck: ["f0", PINES] });
    expect(zoneOf(done.run.state, PINES)).toBe("encounterDeck");
  });
});

describe("307086 Pines and Firs", () => {
  lineSpec("307086:A:1", "each player exhausts a character at the end of the round", (effects) => {
    const made = make({ seats: 2, staging: [PINES] }, effects);
    // Read before the next refresh: the round's end comes after the refresh phase.
    const after = roundEnd(made);
    expect([0, 1].map((seat) => after.seats[seat]!.heroes.filter((id) => after.cards[id]!.exhausted).length)).toEqual([1, 1]);
  });

  lineSpec("307086:A:2", "+1 Attack for each location engaged with the defending player, itself included", (effects) => {
    const done = attack(effects, "f0", PINES, { seats: 2, engaged: [{ code: PINES, seat: 0 }, { code: SEA, seat: 0 }, { code: OAKS, seat: 1 }] });
    // Attack 3 + 2 against Defense 2, then Sea of Trees' 2 on the exhausted hero.
    expect(card(done.run.state, "dh1").damage).toBe(5);
    expect(statOf(done.run.state, done.ctx.cards, PINES, "attack")).toBe(3);
  });

  it("307086:A:2 the active location that is considered engaged counts, for the first player", () => {
    const done = attack(EFFECTS, "f0", PINES, { stage: STAGE_2, active: SEA });
    // Attack 3 + 2 (itself and the active location) against Defense 2, then the active location's own 2.
    expect(card(done.run.state, "dh1").damage).toBe(5);
  });

  lineSpec("307086:A:3", "Shadow: +2 Attack", (effects) => {
    const done = attack(effects, PINES, WITHY, {}, { pick: answering("attack").pick });
    // Attack 4 + 2 against Defense 2.
    expect(card(done.run.state, "dh1").damage).toBe(4);
  });

  lineSpec("307086:A:3", "Shadow: or an additional attack against you", (effects) => {
    const done = attack(effects, PINES, SEA, { staging: [WITHY, CHOKE], deck: [PINES, SWAY, "f0"] }, { pick: answering("again").pick, undefended: true });
    // 2 undefended, then 2 + 1 for the new shadow card.
    expect(card(done.run.state, "dh1").damage).toBe(5);
  });
});

describe("307087 Oaks and Ashes", () => {
  const allies: Layout["play"] = [{ code: VET, seat: 0 }, { code: TRACKER, seat: 1 }];

  lineSpec("307087:A:1", "the first player at the end of the round (the token has passed) damages an ally of theirs; X is the stage number", (effects) => {
    const after = roundEnd(make({ seats: 2, staging: [OAKS], play: allies }, effects));
    expect([card(after, VET).damage, card(after, TRACKER).damage]).toEqual([0, 1]);
  });

  it("307087:A:1 X is 2 at stage 2, which destroys a 2 hit point ally", () => {
    const after = roundEnd(make({ stage: STAGE_2, staging: [OAKS], play: [{ code: VET, seat: 0 }] }));
    expect(zoneOf(after, VET)).toBe("discard");
  });

  lineSpec("307087:A:2", "when it attacks, the defending player damages an ally they control", (effects) => {
    const done = attack(effects, "f0", OAKS, { seats: 2, play: allies });
    expect([card(done.run.state, VET).damage, card(done.run.state, TRACKER).damage]).toEqual([1, 0]);
  });
});

describe("307088 Choking Brambles", () => {
  lineSpec("307088:A:1", "each player deals 1 damage to a hero they control", (effects) => {
    const after = roundEnd(make({ seats: 2, staging: [CHOKE] }, effects));
    expect([0, 1].map((seat) => after.seats[seat]!.heroes.reduce((sum, id) => sum + after.cards[id]!.damage, 0))).toEqual([1, 1]);
  });

  lineSpec("307088:A:2", "a defender declared against it takes 1 damage, before the attack", (effects) => {
    const done = attack(effects, "f0", CHOKE, {});
    // 1 from the Forced effect, 1 from Attack 3 against Defense 2.
    expect(card(done.run.state, "dh1").damage).toBe(2);
  });

  it("307088:A:2 an undefended attack declares no defender", () => {
    const done = attack(EFFECTS, "f0", CHOKE, {}, { undefended: true });
    expect(card(done.run.state, "dh1").damage).toBe(3);
  });

  lineSpec("307088:A:3", "Shadow: X damage among the defending player's characters, X the stage number", (effects) => {
    const done = attack(effects, CHOKE, SEA, { stage: STAGE_3, seats: 2 }, { pick: answering("dh2", "dh2", "dh2").pick });
    expect([card(done.run.state, "dh2").damage, card(done.run.state, "dh3").damage]).toEqual([3, 0]);
  });
});

describe("307089 Nameless Tree", () => {
  lineSpec("307089:A:1", "each player discards an event from their hand", (effects) => {
    const after = roundEnd(make({ seats: 2, staging: [NAMELESS], hand: ["filler", "filler"] }, effects));
    expect(after.seats.map((seat) => seat.discard.length)).toEqual([1, 1]);
  });

  it("307089:A:1 a hand with no event loses nothing", () => {
    const after = roundEnd(make({ staging: [NAMELESS], hand: [VET] }));
    expect(discardOf(after)).toEqual([]);
  });

  lineSpec("307089:A:2", "when it attacks, the defending player discards an event", (effects) => {
    const done = attack(effects, "f0", NAMELESS, { seats: 2, hand: ["filler", "filler"] });
    expect(done.run.state.seats.map((seat) => seat.discard.length)).toEqual([1, 0]);
  });

  lineSpec("307089:A:3", "Shadow: +X Attack, X the stage number", (effects) => {
    const done = attack(effects, NAMELESS, WITHY, { stage: STAGE_2 }, { undefended: true });
    expect(card(done.run.state, "dh1").damage).toBe(6);
  });
});

describe("307090 Willow Scion", () => {
  lineSpec("307090:A:1", "the first player discards an attachment they control", (effects) => {
    const made = make({ seats: 2, staging: [SCION], attached: [{ code: PLATE, to: "dh1" }] }, effects);
    const plateOfSecond = updateCard(made.state, idOf(made.state, PLATE), { controller: 1, owner: 1 });
    const after = roundEnd({ ...made, state: plateOfSecond });
    expect(zoneOf(after, PLATE)).toBe("discard");
  });

  it("307090:A:1 an attachment of the other player stays; an encounter card is not theirs to discard", () => {
    const after = roundEnd(make({ seats: 2, staging: [SCION], attached: [{ code: PLATE, to: "dh1" }, { code: SONG, to: "dh3", encounter: true }] }));
    expect([zoneOf(after, PLATE), zoneOf(after, SONG)]).toEqual(["play", "attached"]);
  });

  lineSpec("307090:A:2", "a declared defender loses one player attachment; its Defense goes before the attack", (effects) => {
    const done = attack(effects, "f0", SCION, { attached: [{ code: PLATE, to: "dh1" }, { code: AXE, to: "dh2" }] });
    expect([zoneOf(done.run.state, PLATE), zoneOf(done.run.state, AXE)]).toEqual(["discard", "play"]);
  });

  it("307090:A:2 an encounter attachment on the defender is not discarded", () => {
    const done = attack(EFFECTS, "f0", SCION, { attached: [{ code: SONG, to: "dh1", encounter: true }] });
    expect(zoneOf(done.run.state, SONG)).toBe("attached");
  });
});
