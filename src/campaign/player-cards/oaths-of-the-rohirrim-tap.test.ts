// Rules: rr.cancel, rr.response, rr.action, rr.then, rr.limits, rr.search, rr.modifiers, rr.victory, rr.discard-pile-and-victory-display (data/rules/entries.json).
// The player cards of The Aldburg Plot (301001 to 301011; A Long-extended Party, fan-made: docs/brief.md, Fan-made content), written from their printed lines
// (data/printed/player-cards.json, read against the publisher's pictures). Gavin's first line (301011:A:1) is in oaths-of-the-rohirrim.test.ts.
import { beforeAll, describe, expect, it } from "vitest";

import type { Effect } from "../../catalog/boundary.ts";
import { EFFECTS } from "../../effects/index.ts";
import { definePrinted } from "../../rules/core/printed.ts";
import { updateCard } from "../../rules/core/state.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import { fixtureDefinition } from "../../rules/core/test-fixture.ts";
import { reduce, startScenario } from "../../rules/engine/reduce.ts";
import { SIDE_CARDS } from "../../rules/families/sidequests/fixture.ts";
import { playCost } from "../../rules/player/attach.ts";
import { payFor, starterBase } from "../../../test/scenarios/a-shadow-of-the-past/starter-scene.ts";
import { loadPrinted } from "../../../test/harness/catalog.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { type Run, type Scene, type Table, begin, idsOf, send } from "../../../test/harness/scene.ts";
import { atDefense, canPlay, hosts, playerTable, choices, destroyed, enter, fillers, passAll, play, playerTableFor, sendUnledgered, stat, threatened, triggers } from "../../../test/harness/player-table.ts";

const FATTY = "301001";
const WIDFAST = "301002";
const LILY = "301003";
const LESSON = "301004";
const THERE = "301005";
const SHIRRIFF = "301006";
const WEEP = "301007";
const FEAR = "301008";
const HORN = "301009";
const TOM = "301010";
const GAVIN = "301011";
// A stand-in enemy that is non-unique with Threat 2, Attack 2 and Defense 1 (engagement cost 50: it stays in the staging area), a unique one, and an Orc of the same Trait as the Goblin in the victory display.
const LURKER = "lurker";
const UNIQUE = "unique";
const ORC = "orc";
const GOBLIN = "goblin";
const HOBBIT = "hobbit";
const CREATURE = "creature";
const SAGE = "sage";
const GRIEF = "grief";
const SCOUT = "scout";
const WARRIOR = "warrior";
const SPIRIT = "spirit";
const BOOST = "boost";
const BRUTE = "brute";
const PLACE = "place";
const ROAD = "road";
const DOCK = "dock";
const PAL = "pal";
const CARD = "card";

let base: Awaited<ReturnType<typeof starterBase>>;

// A treachery whose shadow effect gives the attacker +3 Attack (a fixture record, line fixture:A:1).
const boostShadow: Effect = { id: "boost:shadow:1", cardCode: BOOST, lines: ["fixture:A:1"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 3, until: "endOfAttack", target: "attacker" }] };

const plain = playerTableFor(() => base);
const table = (effects: readonly Effect[], scene: Scene = {}, resources = 6): Table => plain([...effects, boostShadow], scene, resources);

beforeAll(async () => {
  const starter = await starterBase();
  const cards = new Map([...starter.cards, ...(await loadPrinted([FATTY, WIDFAST, LILY, LESSON, THERE, SHIRRIFF, WEEP, FEAR, HORN, TOM, GAVIN]))]);
  cards.set(LURKER, definePrinted({ code: LURKER, name: "Lurker", type: "enemy", threat: 2, engagementCost: 50, attack: 2, defense: 1, health: 9 }));
  cards.set(UNIQUE, definePrinted({ code: UNIQUE, name: "Unique", type: "enemy", isUnique: true, threat: 2, engagementCost: 50, attack: 2, defense: 1, health: 9 }));
  cards.set(ORC, definePrinted({ code: ORC, name: "Orc", type: "enemy", threat: 1, engagementCost: 50, attack: 1, defense: 1, health: 9, traits: ["Orc"] }));
  cards.set(GOBLIN, definePrinted({ code: GOBLIN, name: "Goblin", type: "enemy", threat: 1, engagementCost: 50, attack: 1, defense: 1, health: 9, traits: ["Goblin", "Orc"] }));
  cards.set(HOBBIT, definePrinted({ code: HOBBIT, name: "Hobbit Ally", type: "ally", sphere: "lore", cost: 1, willpower: 1, attack: 2, defense: 3, health: 2, traits: ["Hobbit"] }));
  cards.set(CREATURE, definePrinted({ code: CREATURE, name: "Hunting Hound", type: "ally", sphere: "lore", cost: 3, willpower: 1, attack: 1, defense: 1, health: 2, traits: ["Creature"] }));
  cards.set(SAGE, definePrinted({ code: SAGE, name: "Sage", type: "hero", sphere: "lore", threat: 5, willpower: 1, attack: 1, defense: 1, health: 3, traits: ["Noldor"] }));
  cards.set(WARRIOR, definePrinted({ code: WARRIOR, name: "Warrior", type: "hero", sphere: "tactics", threat: 6, willpower: 1, attack: 2, defense: 1, health: 3, traits: ["Warrior"] }));
  cards.set(SPIRIT, definePrinted({ code: SPIRIT, name: "Spirit", type: "hero", sphere: "spirit", threat: 5, willpower: 1, attack: 1, defense: 1, health: 3 }));
  cards.set(SCOUT, definePrinted({ code: SCOUT, name: "Scout", type: "hero", sphere: "tactics", threat: 6, willpower: 1, attack: 1, defense: 1, health: 3, traits: ["Scout"] }));
  cards.set(GRIEF, definePrinted({ code: GRIEF, name: "Grief", type: "treachery" }));
  cards.set(BOOST, definePrinted({ code: BOOST, name: "Boost", type: "treachery" }));
  cards.set(BRUTE, definePrinted({ code: BRUTE, name: "Brute", type: "enemy", threat: 1, engagementCost: 50, attack: 2, defense: 0, health: 9 }));
  cards.set(PLACE, definePrinted({ code: PLACE, name: "Place", type: "location", threat: 1, questPoints: 3 }));
  cards.set(ROAD, definePrinted({ code: ROAD, name: "Road", type: "location", threat: 1, questPoints: 2 }));
  cards.set(DOCK, definePrinted({ code: DOCK, name: "Dock", type: "location", threat: 1, questPoints: 2 }));
  base = { ...starter, cards };
});

const trigger = (run: Run, tab: Table, cardId: string, effectId: string, payments?: { heroId: string; amount: number }[]): Run => send(run, { type: "Trigger", cardId, effectId, ...(payments ? { payments } : {}) }, tab.ctx);

// The quest phase from the commit step: nothing commits, Pass reveals the encounter deck's top card (the staging step) and stops where the engine asks for a Response.
function revealed(tab: Table, state = tab.state): Run {
  const open = { ...state, phase: "Quest" as const, boundaryPhase: "Quest" as const, mode: "questCommit" as const, window: { kind: "pass" as const }, activeSeat: 0 };
  return send(begin(open), { type: "Pass" }, tab.ctx);
}

// A game of the fixture quest as it starts: the heroes and the deck of one player, the opening hand kept so that the Setup lines of the heroes resolve (src/rules/families/sidequests/setup.ts).
function started(effects: readonly Effect[], heroes: readonly string[], deck: readonly string[], seed = 4): { state: ScenarioState; ctx: { effects: readonly Effect[]; cards: typeof base.cards } } {
  const ctx = { effects, cards: new Map([...SIDE_CARDS, ...base.cards]) };
  let state = startScenario({ seatCount: 1, seed, threatModifier: 0, definition: fixtureDefinition(["stage"]), seats: [{ heroes: [...heroes], deck: [...deck] }], encounterDeck: [], questDeck: ["stage"] }, ctx);
  for (let guard = 0; guard < 6 && state.window?.kind === "mulligan"; guard += 1) {
    const kept = reduce(state, { type: "Keep" }, ctx);
    if (kept.ok) state = kept.state;
  }
  return { state, ctx };
}

describe("Fatty Bolger (301001:A:1, A:2)", () => {
  // "Setup: Reduce your threat by 2.": the heroes' starting threat is 20 with the stand-in's 8 on the table; the record lowers it by 2.
  lineSpec("301001:A:1", "Fatty Bolger: setup reduces the threat by 2", (effects) => {
    const without = started(effects, [PAL], Array.from({ length: 12 }, () => CARD)).state.seats[0]?.threat ?? 0;
    const withFatty = started(effects, [PAL, FATTY], Array.from({ length: 12 }, () => CARD)).state.seats[0]?.threat ?? 0;
    const printedThreat = base.cards.get(FATTY)?.threat ?? 0;
    expect(withFatty).toBe(without + printedThreat - 2);
  });

  // "Response: After a non-unique enemy is revealed from the encounter deck, raise your threat by 4 and exhaust Fatty Bolger to cancel its effects and place it in the victory display. (Limit once per game.)":
  // the enemy goes to the victory display, the threat rises by 4 and Fatty exhausts; a unique enemy is not offered; the limit holds for the game.
  lineSpec("301001:A:2", "Fatty Bolger: cancel a revealed non-unique enemy into the victory display", (effects) => {
    const tab = table(effects, { start: "quest", heroes: [{ code: PAL, seat: 0 }, { code: FATTY, seat: 0 }], deck: [LURKER, LURKER] });
    const fatty = idsOf(tab, FATTY);
    const run = revealed(tab);
    expect(triggers(run.state, tab)).toContain("301001:response:1");
    const done = trigger(run, tab, fatty, "301001:response:1");
    expect(done.state.victory.map((id) => done.state.cards[id]?.code)).toEqual([LURKER]);
    expect(done.state.cards[fatty]?.exhausted).toBe(true);
    expect(done.state.seats[0]?.threat).toBe((tab.state.seats[0]?.threat ?? 0) + 4);
    const unique = revealed(table(effects, { start: "quest", heroes: [{ code: PAL, seat: 0 }, { code: FATTY, seat: 0 }], deck: [UNIQUE, UNIQUE] }));
    expect(triggers(unique.state, tab)).not.toContain("301001:response:1");
  });
});

describe("Fatty Bolger limit (301001:A:2)", () => {
  // "(Limit once per game for the group.)": Fatty readied after the first use is not offered a second time for the next enemy revealed, whoever holds him.
  it("301001:A:2 Fatty Bolger: a second use is refused, once per game for the group", () => {
    const tab = table(EFFECTS, { start: "quest", heroes: [{ code: PAL, seat: 0 }, { code: FATTY, seat: 0 }], deck: [LURKER, LURKER] });
    const fatty = idsOf(tab, FATTY);
    const used = trigger(revealed(tab), tab, fatty, "301001:response:1");
    const again = revealed(tab, updateCard(used.state, fatty, { exhausted: false }));
    expect(triggers(again.state, tab)).not.toContain("301001:response:1");
  });
});

describe("Widfast (301002:A:1, A:2)", () => {
  // "Setup: Add 1 Creature ally from your collection to your hand. It costs 2 less this round.": the Creature ally is in the hand with a discount of 2 for that card only.
  lineSpec("301002:A:1", "Widfast: setup adds a Creature ally from the collection to the hand", (effects) => {
    const asked = started(effects, [PAL, WIDFAST], Array.from({ length: 12 }, () => CARD));
    expect(asked.state.window?.kind).toBe("choose");
    const optionId = Object.values(asked.state.cards).find((card) => card.code === CREATURE)?.id ?? "";
    const answered = reduce(asked.state, { type: "Choose", optionId }, asked.ctx);
    const state = answered.ok ? answered.state : asked.state;
    const hand = (state.seats[0]?.hand ?? []).map((id) => state.cards[id]?.code);
    expect(hand).toContain(CREATURE);
    expect((state.discounts ?? []).map((discount) => discount.amount)).toEqual([2]);
  });

  // "Travel Action: If there is 1 active location, spend 1 resource from Widfast's pool to travel to another location, resolving its Travel effect. (There are now 2 active locations.)":
  // with the Place active, the Travel Action travels to the Road (taken without asking: the only location in the staging area), which joins the Place as an active location; 1 resource is spent.
  const travelling = (effects: readonly Effect[], staging: readonly string[]) => {
    const tab = table(effects, { start: "travel", heroes: [{ code: WIDFAST, seat: 0 }], active: PLACE, staging });
    const funded = { ...tab, state: updateCard(tab.state, idsOf(tab, WIDFAST), { resources: 2 }) };
    return { tab: funded, run: sendUnledgered(begin(funded.state), { type: "DeclineTravel" }, funded.ctx) };
  };
  lineSpec("301002:A:2", "Widfast: travel as a second active location for 1 resource", (effects) => {
    const { tab, run } = travelling(effects, [ROAD]);
    const [widfast, road, place] = [idsOf(tab, WIDFAST), idsOf(tab, ROAD), idsOf(tab, PLACE)];
    expect(triggers(run.state, tab)).toContain("301002:action:1");
    const done = trigger(run, tab, widfast, "301002:action:1", [{ heroId: widfast, amount: 1 }]);
    expect(done.state.cards[road]?.zone).toBe("secondActiveLocation");
    expect(done.state.cards[place]?.zone).toBe("activeLocation");
    expect(done.state.cards[widfast]?.resources).toBe((tab.state.cards[widfast]?.resources ?? 0) - 1);
    // With 2 active locations, or none to travel to, the Action is not offered.
    expect(triggers(done.state, tab)).not.toContain("301002:action:1");
    expect(triggers(travelling(effects, []).run.state, tab)).not.toContain("301002:action:1");
  });
});

describe("Lily Cotton (301003:A:1)", () => {
  // "Action: Exhaust Lily Cotton to ready a different Hobbit ally and add her willpower, attack and defense to that ally's until the end of the phase. At the end of the phase, if that ally is still in play,
  // return it to its owner's hand. (Limit once per phase.)": the exhausted Hobbit readies, gets Lily's three values, and returns to the hand when the phase ends; Lily herself is never the target.
  lineSpec("301003:A:1", "Lily Cotton: ready another Hobbit ally, add her values, a second use in the phase is refused, it returns at the end of the phase", (effects) => {
    const tab = table(effects, { heroes: [{ code: PAL, seat: 0 }], allies: [{ code: LILY, seat: 0 }, { code: HOBBIT, seat: 0 }] });
    const [lily, hobbit] = [idsOf(tab, LILY), idsOf(tab, HOBBIT)];
    const state = updateCard(tab.state, hobbit, { exhausted: true });
    expect(triggers(state, tab)).toContain("301003:action:1");
    const run = trigger(begin(state), tab, lily, "301003:action:1");
    expect(run.state.cards[lily]?.exhausted).toBe(true);
    expect(run.state.cards[hobbit]?.exhausted).toBe(false);
    for (const which of ["willpower", "attack", "defense"] as const) expect(stat(run.state, tab, hobbit, which)).toBe(stat(state, tab, hobbit, which) + stat(state, tab, lily, which));
    const over = enter(run.state, tab, "questCommit");
    expect(over.state.cards[hobbit]?.zone).toBe("hand");
    expect(over.state.cards[lily]?.zone).toBe("play");
    // Limit once per phase, and a lone Lily has no other Hobbit to ready.
    expect(triggers(run.state, tab)).not.toContain("301003:action:1");
    const alone = table(effects, { heroes: [{ code: PAL, seat: 0 }], allies: [{ code: LILY, seat: 0 }] });
    expect(triggers(alone.state, alone)).not.toContain("301003:action:1");
  });
});

describe("Lily Cotton limit (301003:A:1)", () => {
  // "(Limit once per phase.)": after one use Lily is exhausted and a second use in the same phase is refused, with her readied too; the next phase it is offered again.
  it("301003:A:1 Lily Cotton: a second use in the same phase is refused, and again in the next phase", () => {
    const tab = table(EFFECTS, { heroes: [{ code: PAL, seat: 0 }], allies: [{ code: LILY, seat: 0 }, { code: HOBBIT, seat: 0 }, { code: HOBBIT, seat: 0 }] });
    const [lily, hobbit] = [idsOf(tab, LILY), tab.ids[HOBBIT]?.[0] ?? ""];
    const used = trigger(begin(updateCard(tab.state, hobbit, { exhausted: true })), tab, lily, "301003:action:1");
    expect(triggers(updateCard(used.state, lily, { exhausted: false }), tab)).not.toContain("301003:action:1");
    const next = enter(updateCard(used.state, lily, { exhausted: false }), tab, "questCommit");
    expect(triggers(next.state, tab)).toContain("301003:action:1");
  });
});

describe("A Lesson in Caution (301004:A:2)", () => {
  const lesson = (effects: readonly Effect[], threat = 8) => {
    const tab = threatened(table(effects, { heroes: [{ code: PAL, seat: 0 }], hand: [{ code: LESSON, seat: 0 }, { code: HOBBIT, seat: 0 }], playerDeck: fillers(CARD, 3) }), threat);
    return { tab, run: play(begin(tab.state), tab, idsOf(tab, LESSON)) };
  };

  // "Action: Draw 1 card. Then, either reduce your threat by 2, or the next card you play this phase gains secrecy 1.": the card is drawn, then the choice is asked; the first option lowers the threat by 2.
  lineSpec("301004:A:2", "A Lesson in Caution: draw 1, then reduce the threat by 2", (effects) => {
    // The event itself is still in the hand while its choice is asked, so the drawn card makes one more.
    const { tab, run } = lesson(effects);
    expect(run.state.seats[0]?.hand).toHaveLength((tab.state.seats[0]?.hand.length ?? 0) + 1);
    expect(choices(run.state, tab)).toEqual(["threat", "secrecy"]);
    const done = sendUnledgered(run, { type: "Choose", optionId: "threat" }, tab.ctx);
    expect(done.state.seats[0]?.threat).toBe(6);
  });

  // The second option: the next card played this phase gains secrecy 1, so it costs 1 less while the threat is 20 or less, and 1 less only for that card.
  it("301004:A:2 A Lesson in Caution: the next card played gains secrecy 1", () => {
    const { tab, run } = lesson(EFFECTS);
    const done = sendUnledgered(run, { type: "Choose", optionId: "secrecy" }, tab.ctx);
    const ally = idsOf(tab, HOBBIT);
    expect(playCost(tab.state, ally, 0, tab.ctx)).toBe(1);
    expect(playCost(done.state, ally, 0, tab.ctx)).toBe(0);
    const high = sendUnledgered(lesson(EFFECTS, 25).run, { type: "Choose", optionId: "secrecy" }, tab.ctx);
    expect(playCost(high.state, ally, 0, tab.ctx)).toBe(1);
  });
});

describe("There and Back Again (301005:A:2)", () => {
  // "Response: After a Hobbit ally leaves play, search your hand and discard pile for a copy of that ally and put it into play, under any player's control.": the Hobbit ally is destroyed, the copy in the hand
  // enters play (the event is played from the hand for its cost); a copy in the discard pile can be taken as well, and an ally of another title is not one.
  lineSpec("301005:A:2", "There and Back Again: put a copy of the Hobbit ally that left play into play", (effects) => {
    const tab = table(effects, { heroes: [{ code: PAL, seat: 0 }], allies: [{ code: HOBBIT, seat: 0 }], hand: [{ code: THERE, seat: 0 }, { code: HOBBIT, seat: 0 }, { code: CREATURE, seat: 0 }] });
    const [event, ally] = [idsOf(tab, THERE), tab.ids[HOBBIT]?.[0] ?? ""];
    const copy = tab.ids[HOBBIT]?.[1] ?? "";
    const run = destroyed(tab.state, tab, ally);
    expect(run.state.cards[ally]?.zone).toBe("discard");
    expect(triggers(run.state, tab)).toContain("301005:response:1");
    let played = trigger(run, tab, event, "301005:response:1", payFor(run.state, tab.ctx, event));
    for (const option of choices(played.state, tab)) if (option === "hand") played = sendUnledgered(played, { type: "Choose", optionId: option }, tab.ctx);
    played = passAll(played, tab.ctx, { responses: true });
    expect(played.state.cards[copy]?.zone).toBe("play");
    expect(played.state.cards[idsOf(tab, CREATURE)]?.zone).toBe("hand");
  });

  // With no copy in the hand, the one the discard pile holds (the ally that just left play) is the only choice and goes into play without a question.
  it("301005:A:2 There and Back Again: the copy is searched for in the discard pile as well", () => {
    const tab = table(EFFECTS, { heroes: [{ code: PAL, seat: 0 }], allies: [{ code: HOBBIT, seat: 0 }], hand: [{ code: THERE, seat: 0 }] });
    const [event, ally] = [idsOf(tab, THERE), idsOf(tab, HOBBIT)];
    const run = destroyed(tab.state, tab, ally);
    const played = passAll(trigger(run, tab, event, "301005:response:1", payFor(run.state, tab.ctx, event)), tab.ctx, { responses: true });
    expect(played.state.cards[ally]?.zone).toBe("play");
  });
});

describe("Buckland Shirriff (301006:A:2)", () => {
  // "Response: After an enemy that shares a Trait with an enemy in the victory display is added to the staging area, spend 1 lore resource to put Buckland Shirriff into play from your hand, under your control.":
  // the Goblin is in the victory display; the Orc revealed shares the Orc Trait, so the Shirriff enters play and the lore hero pays 1; a Lurker (no Trait) does not offer it.
  const revealing = (effects: readonly Effect[], top: string) => {
    const tab = table(effects, { start: "quest", heroes: [{ code: SAGE, seat: 0 }], hand: [{ code: SHIRRIFF, seat: 0 }], victory: [GOBLIN], deck: [top, top] });
    return { tab, run: revealed(tab) };
  };
  lineSpec("301006:A:2", "Buckland Shirriff: put into play after an enemy sharing a Trait with the victory display is added to the staging area", (effects) => {
    const { tab, run } = revealing(effects, ORC);
    const [shirriff, sage] = [idsOf(tab, SHIRRIFF), idsOf(tab, SAGE)];
    expect(triggers(run.state, tab)).toContain("301006:response:1");
    const done = trigger(run, tab, shirriff, "301006:response:1", [{ heroId: sage, amount: 1 }]);
    expect(done.state.cards[shirriff]?.zone).toBe("play");
    expect(done.state.cards[sage]?.resources).toBe((tab.state.cards[sage]?.resources ?? 0) - 1);
    expect(triggers(revealing(effects, LURKER).run.state, tab)).not.toContain("301006:response:1");
  });
});

describe("Weep No More! (301007:A:1, A:2)", () => {
  const pay = (run: Run, tab: Table, card: string) => payFor(run.state, tab.ctx, card);

  // "Response: After a "when revealed" effect on a treachery card resolves, add Weep No More! to the victory display to add that treachery card to the victory display.": the treachery just revealed goes to the
  // victory display with the event; it is not discarded.
  lineSpec("301007:A:2", "Weep No More!: after a treachery's when revealed effect, both go to the victory display", (effects) => {
    const tab = table(effects, { start: "quest", heroes: [{ code: SAGE, seat: 0 }], hand: [{ code: WEEP, seat: 0 }], deck: [GRIEF, GRIEF] });
    const [weep, grief] = [idsOf(tab, WEEP), tab.ids[GRIEF]?.[0] ?? ""];
    const run = revealed(tab);
    expect(triggers(run.state, tab)).toContain("301007:response:1");
    const done = trigger(run, tab, weep, "301007:response:1", pay(run, tab, weep));
    expect(done.state.cards[weep]?.zone).toBe("victory");
    expect(done.state.cards[grief]?.zone).toBe("victory");
    // An enemy revealed is no treachery.
    const enemy = revealed(table(effects, { start: "quest", heroes: [{ code: SAGE, seat: 0 }], hand: [{ code: WEEP, seat: 0 }], deck: [LURKER, LURKER] }));
    expect(triggers(enemy.state, tab)).not.toContain("301007:response:1");
  });

  // "or a shadow effect on a treachery card resolves": the Brute attacks the hero, the Boost shadow card resolves, and the event adds it to the victory display.
  it("301007:A:2 Weep No More!: after a shadow effect on a treachery resolves", () => {
    const tab = table(EFFECTS, { heroes: [{ code: PAL, seat: 0 }, { code: SAGE, seat: 0 }], hand: [{ code: WEEP, seat: 0 }], engaged: [{ code: BRUTE, seat: 0 }], deck: [BOOST] });
    const [weep, boost, pal] = [idsOf(tab, WEEP), idsOf(tab, BOOST), idsOf(tab, PAL)];
    let run = atDefense(tab);
    run = passAll(send(run, { type: "DeclareDefender", defenderId: pal }, tab.ctx), tab.ctx);
    expect(triggers(run.state, tab)).toContain("301007:response:2");
    run = trigger(run, tab, weep, "301007:response:2", pay(run, tab, weep));
    expect(run.state.cards[weep]?.zone).toBe("victory");
    expect(run.state.cards[boost]?.zone).toBe("victory");
  });

  const played = (effects: readonly Effect[], copies: number) => {
    const tab = table(effects, { start: "quest", heroes: [{ code: SAGE, seat: 0 }], hand: [{ code: WEEP, seat: 0 }], deck: [GRIEF, GRIEF], victory: Array.from({ length: copies }, () => WEEP) });
    const run = revealed(tab);
    const card = tab.ids[WEEP]?.find((id) => tab.state.cards[id]?.zone === "hand") ?? "";
    const offered = triggers(run.state, tab).includes("301007:response:1");
    if (!offered) return { offered, weep: tab.state.cards[card]?.zone, grief: run.state.cards[tab.ids[GRIEF]?.[0] ?? ""]?.zone };
    const done = trigger(run, tab, card, "301007:response:1", pay(run, tab, card));
    return { offered, weep: done.state.cards[card]?.zone, grief: done.state.cards[tab.ids[GRIEF]?.[0] ?? ""]?.zone };
  };

  // "Limit 3 copies of Weep No More! in the victory display.": with 2 there the event is the third and the treachery follows it. "Add ~ to the victory display" is the cost (the text before "to", `rr.cost`); with 3 there the cost cannot be
  // paid (`hrd.limit-one-in-victory-display`), so the Response is not offered: the event stays in the hand and the treachery goes to the encounter discard pile as any revealed treachery does.
  lineSpec("301007:A:1", "Weep No More!: limit 3 copies in the victory display", (effects) => {
    expect(played(effects, 2)).toEqual({ offered: true, weep: "victory", grief: "victory" });
    expect(played(effects, 3).offered).toBe(false);
  });

  it("301007:A:1 Weep No More!: the third copy is added to the victory display and with three there the Response is not offered", () => {
    expect(played(EFFECTS, 2).weep).toBe("victory");
    expect(played(EFFECTS, 3)).toMatchObject({ offered: false, weep: "hand" });
  });

  it("301007:A:2 Weep No More!: the Response sent with three copies in the victory display is refused", () => {
    const tab = table(EFFECTS, { start: "quest", heroes: [{ code: SAGE, seat: 0 }], hand: [{ code: WEEP, seat: 0 }], deck: [GRIEF, GRIEF], victory: [WEEP, WEEP, WEEP] });
    const run = revealed(tab);
    const card = tab.ids[WEEP]?.find((id) => tab.state.cards[id]?.zone === "hand") ?? "";
    expect(() => trigger(run, tab, card, "301007:response:1", pay(run, tab, card))).toThrow(/refused/);
  });

  // "after a "when revealed" effect ... resolves": a canceled effect is not resolved (`rr.cancel`), so the Response is not offered for it. The stand-in treachery has a When Revealed effect (raise threat 1) and a stand-in Response cancels it.
  it("301007:A:2 Weep No More!: not offered for a treachery whose when revealed effect was canceled", () => {
    const sting: Effect = { id: "grief:whenRevealed:1", cardCode: GRIEF, lines: ["fixture:A:2"], timing: "whenRevealed", instructions: [{ verb: "RaiseThreat", amount: 1 }] };
    const veto: Effect = { id: "sage:response:1", cardCode: SAGE, lines: ["fixture:A:3"], timing: "response", trigger: "whenRevealedPending", subject: { type: "treachery", control: "any" }, cost: { kind: "exhaustSelf" }, instructions: [{ verb: "CancelEffect" }] };
    const tab = table([...EFFECTS, sting, veto], { start: "quest", heroes: [{ code: SAGE, seat: 0 }], hand: [{ code: WEEP, seat: 0 }], deck: [GRIEF, GRIEF] });
    const sage = idsOf(tab, SAGE);
    const pending = revealed(tab);
    expect(triggers(pending.state, tab)).toContain("sage:response:1");
    const canceled = trigger(pending, tab, sage, "sage:response:1");
    expect(canceled.state.seats[0]?.threat, "the canceled effect did not resolve").toBe(tab.state.seats[0]?.threat);
    expect(triggers(canceled.state, tab)).not.toContain("301007:response:1");
    // Left to resolve, the same effect hears the Response.
    // (a stand-in record names no ledger line, so the step is read without the cause check)
    const passed = reduce(pending.state, { type: "Pass" }, tab.ctx);
    const resolved = passed.ok ? passed.state : pending.state;
    expect(resolved.seats[0]?.threat).toBe((tab.state.seats[0]?.threat ?? 0) + 1);
    expect(triggers(resolved, tab)).toContain("301007:response:1");
  });
});

describe("Fear! Fire! Foes! (301008:A:1, A:2)", () => {
  const feared = (effects: readonly Effect[], heroes: readonly string[], staging: readonly string[]) =>
    table(effects, { heroes: heroes.map((code) => ({ code, seat: 0 })), hand: [{ code: FEAR, seat: 0 }], staging });

  // "Play only if you do not control a Warrior hero.": playable with the Sage and the Pal; not with a Warrior hero in play.
  lineSpec("301008:A:1", "Fear! Fire! Foes!: play only if you do not control a Warrior hero", (effects) => {
    const free = feared(effects, [SAGE, PAL], [LURKER]);
    expect(canPlay(free.state, free, idsOf(free, FEAR))).toBe(true);
    const warrior = feared(effects, [SAGE, WARRIOR], [LURKER]);
    expect(canPlay(warrior.state, warrior, idsOf(warrior, FEAR))).toBe(false);
  });

  // "Action: Choose a non-unique enemy and an attribute (threat, attack, or defense). Until the end of the phase, reduce the chosen attribute of that enemy to 0.": the Lurker (Threat 2, Attack 2, Defense 1) gets the
  // chosen attribute at 0 and the others stay; the effect ends with the phase; a unique enemy is not a choice.
  lineSpec("301008:A:2", "Fear! Fire! Foes!: reduce the chosen attribute of a non-unique enemy to 0 until the end of the phase", (effects) => {
    const tab = feared(effects, [SAGE], [LURKER, UNIQUE]);
    const [lurker, unique] = [idsOf(tab, LURKER), idsOf(tab, UNIQUE)];
    const played = play(begin(tab.state), tab, idsOf(tab, FEAR));
    expect(choices(played.state, tab)).toEqual(["threat", "attack", "defense"]);
    const done = sendUnledgered(played, { type: "Choose", optionId: "attack" }, tab.ctx);
    expect(stat(done.state, tab, lurker, "attack")).toBe(0);
    expect(stat(done.state, tab, lurker, "threat")).toBe(2);
    expect(stat(done.state, tab, lurker, "defense")).toBe(1);
    expect(stat(done.state, tab, unique, "attack")).toBe(2);
    const threat = stat(sendUnledgered(play(begin(tab.state), tab, idsOf(tab, FEAR)), { type: "Choose", optionId: "threat" }, tab.ctx).state, tab, lurker, "threat");
    expect(threat).toBe(0);
    expect(stat(enter(done.state, tab, "questCommit").state, tab, lurker, "attack")).toBe(2);
  });
});

describe("Horn-call of Buckland (301009:A:1, A:2)", () => {
  // "Attach to a lore or Hobbit hero.": the Sage (lore) and the Pal (a Hobbit) are offered, the Warrior hero and the Hobbit ally are not.
  lineSpec("301009:A:1", "Horn-call of Buckland: attach to a lore or Hobbit hero", (effects) => {
    const tab = table(effects, { heroes: [{ code: SAGE, seat: 0 }, { code: PAL, seat: 0 }, { code: WARRIOR, seat: 0 }], allies: [{ code: HOBBIT, seat: 0 }], hand: [{ code: HORN, seat: 0 }] });
    expect(hosts(tab, idsOf(tab, HORN))).toEqual([idsOf(tab, SAGE), idsOf(tab, PAL)].sort());
  });

  // "Response: After you engage an enemy that shares a Trait with an enemy in the victory display, exhaust Horn-call of Buckland to ready attached hero. Then, that enemy gets -1 attack and -1 defense until the end of the
  // round.": the exhausted Pal readies and the Orc (Attack 1, Defense 1) engaged in the encounter phase gets -1 and -1 (a Lurker, with no shared Trait, gives no Response); the hero must have readied for the "Then" part.
  const engaging = (effects: readonly Effect[], enemy: string, exhaustHero = true) => {
    const tab = threatened(table(effects, { start: "encounter", heroes: [{ code: PAL, seat: 0 }], attached: [{ code: HORN, host: PAL }], staging: [enemy], victory: [GOBLIN] }), 60);
    const withHero = exhaustHero ? { ...tab, state: updateCard(tab.state, idsOf(tab, PAL), { exhausted: true }) } : tab;
    const run = sendUnledgered(begin(withHero.state), { type: "Engage", enemyId: idsOf(withHero, enemy) }, withHero.ctx);
    return { tab: withHero, run };
  };
  lineSpec("301009:A:2", "Horn-call of Buckland: ready the hero, the enemy gets -1 attack and -1 defense until the end of the round", (effects) => {
    const { tab, run } = engaging(effects, ORC);
    const [horn, pal, orc] = [idsOf(tab, HORN), idsOf(tab, PAL), idsOf(tab, ORC)];
    expect(triggers(run.state, tab)).toContain("301009:response:1");
    const done = trigger(run, tab, horn, "301009:response:1");
    expect(done.state.cards[horn]?.exhausted).toBe(true);
    expect(done.state.cards[pal]?.exhausted).toBe(false);
    expect(stat(done.state, tab, orc, "attack")).toBe(stat(tab.state, tab, orc, "attack") - 1);
    expect(stat(done.state, tab, orc, "defense")).toBe(stat(tab.state, tab, orc, "defense") - 1);
    expect(triggers(engaging(effects, LURKER).run.state, tab)).not.toContain("301009:response:1");
    expect(stat(enter(done.state, tab, "beginRound").state, tab, orc, "attack")).toBe(stat(tab.state, tab, orc, "attack"));
  });

  // "until the end of the round": the penalty is gone when the next round begins.
  it("301009:A:2 Horn-call of Buckland: the penalty ends at the end of the round", () => {
    const { tab, run } = engaging(EFFECTS, ORC);
    const done = trigger(run, tab, idsOf(tab, HORN), "301009:response:1");
    const orc = idsOf(tab, ORC);
    expect(stat(done.state, tab, orc, "attack")).toBe(stat(tab.state, tab, orc, "attack") - 1);
    expect(stat(enter(done.state, tab, "beginRound").state, tab, orc, "attack")).toBe(stat(tab.state, tab, orc, "attack"));
  });

  // A hero that is ready already has nothing to ready, so the Response has no effect on the game and is not offered (rr.triggered-ability).
  it("301009:A:2 Horn-call of Buckland: not offered while the attached hero is ready", () => {
    const { tab, run } = engaging(EFFECTS, ORC, false);
    expect(triggers(run.state, tab)).not.toContain("301009:response:1");
  });
});

describe("Young Tom (301010:A:1)", () => {
  // "During the round that Young Tom enters play, enemies get +5 engagement cost.": with Tom in the hand nothing changes; once he is played the Orc's engagement cost is 5 higher, and at the start of the next round it is the printed one again.
  lineSpec("301010:A:1", "Young Tom: enemies get +5 engagement cost in the round he enters play", (effects) => {
    const tab = table(effects, { heroes: [{ code: SPIRIT, seat: 0 }], hand: [{ code: TOM, seat: 0 }], staging: [ORC] });
    const orc = idsOf(tab, ORC);
    const printed = stat(tab.state, tab, orc, "engagementCost");
    const run = play(begin(tab.state), tab, idsOf(tab, TOM));
    expect(stat(run.state, tab, orc, "engagementCost")).toBe(printed + 5);
    expect(stat(enter(run.state, tab, "beginRound").state, tab, orc, "engagementCost")).toBe(printed);
  });
});

describe("Gavin (301011:A:2)", () => {
  // The Scout hero and the Pal in the game, Gavin an ally; the encounter deck holds `deck`.
  const gavin = (effects: readonly Effect[], deck: readonly string[]) => {
    const tab = table(effects, { start: "quest", heroes: [{ code: SCOUT, seat: 0 }, { code: PAL, seat: 0 }], allies: [{ code: GAVIN, seat: 0 }], deck });
    return { tab, run: revealed(tab) };
  };

  // "Response: After an encounter card without surge is revealed, exhaust Gavin to give that card surge and add 1 resource to the pool of a Scout hero you control. If the next encounter card revealed is not a location, discard it
  // without resolving its effects.": the first Lurker gets surge, the Scout hero gains 1 resource, and the next card (the Unique enemy) is discarded; the card after that is revealed as usual.
  lineSpec("301011:A:2", "Gavin: give the revealed card surge, add 1 resource to a Scout hero, discard the next card unless it is a location", (effects) => {
    const { tab, run } = gavin(effects, [LURKER, UNIQUE, ORC]);
    const [gavinId, scout] = [idsOf(tab, GAVIN), idsOf(tab, SCOUT)];
    expect(triggers(run.state, tab)).toContain("301011:response:1");
    const done = passAll(trigger(run, tab, gavinId, "301011:response:1"), tab.ctx, { responses: true });
    expect(done.state.cards[gavinId]?.exhausted).toBe(true);
    expect(done.state.cards[scout]?.resources).toBe((tab.state.cards[scout]?.resources ?? 0) + 1);
    expect(done.state.cards[idsOf(tab, LURKER)]?.zone).toBe("staging");
    expect(done.state.cards[idsOf(tab, UNIQUE)]?.zone).toBe("encounterDiscard");
  });

  // "is not a location": a location revealed next stays in the staging area.
  it("301011:A:2 Gavin: a location revealed next is not discarded", () => {
    const { tab, run } = gavin(EFFECTS, [LURKER, PLACE, ORC]);
    const done = passAll(trigger(run, tab, idsOf(tab, GAVIN), "301011:response:1"), tab.ctx, { responses: true });
    expect(done.state.cards[idsOf(tab, PLACE)]?.zone).toBe("staging");
  });

  // "an encounter card without surge": a card that has surge gives no Response.
  it("301011:A:2 Gavin: not offered for a card with surge", () => {
    const surge = definePrinted({ code: "surger", name: "Surger", type: "enemy", threat: 1, engagementCost: 50, attack: 1, defense: 1, health: 3, keywords: { surge: true } });
    const withSurge = { ...base, cards: new Map([...base.cards, ["surger", surge]]) };
    const tab = playerTable(withSurge, [...EFFECTS, boostShadow], { start: "quest", heroes: [{ code: SCOUT, seat: 0 }], allies: [{ code: GAVIN, seat: 0 }], deck: ["surger"] });
    expect(triggers(revealed(tab).state, tab)).not.toContain("301011:response:1");
  });
});
