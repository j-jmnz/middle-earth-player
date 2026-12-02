// Rules: dcce.sailing-tests, dcce.heading, dcce.ship-objectives, rr.forced, rr.first-player, rr.then (data/rules/entries.json). The Sailing test and the sea mechanics of the Cobas Haven and City of Corsairs Nightmare decks (ledger lines 905309:A:1, 905309:A:2, 905402:A:2, 905402:A:3, 905404:A:1,
// 905404:A:2), read from the real records on a table of stand-in cards with the codes of the deck.
import { describe, expect, it } from "vitest";

import { AUTHORED_EFFECTS as COBAS } from "../../../effects/authored/nightmare/dream-chaser/a-storm-on-cobas-haven.ts";
import { AUTHORED_EFFECTS as CORSAIRS } from "../../../effects/authored/nightmare/dream-chaser/the-city-of-corsairs.ts";
import { definePrinted } from "../../core/printed.ts";
import { modifiedStat } from "../../core/keywords.ts";
import { legalIntents } from "../../engine/reduce.ts";
import type { ScenarioState } from "../../core/state.ts";
import { attachTo, spawn } from "../../core/zones.ts";
import { ally, hero } from "../defense/table.ts";
import { seaTable, send, ship, type Table } from "./table.ts";
import { headingOf } from "./heading.ts";

const PATROL_SHIP = "905402";
const WALLS = "905404";
const RUDDER = "905309";
const DREAM_CHASER = "dc";
// The Dream-chaser's two constants: it can be committed to any Sailing test and counts as 2 characters.
const dreamChaser = { id: "dc:constant:1", cardCode: DREAM_CHASER, lines: ["dc:A:1"], timing: "constant" as const, instructions: [{ verb: "ModifyStat" as const, stat: "sailsAnyTest" as const, amount: 1, until: "whileSourceInPlay" as const }, { verb: "ModifyStat" as const, stat: "sailingExtra" as const, amount: 1, until: "whileSourceInPlay" as const }] };

type Setup = { deck: readonly string[]; staging?: readonly string[]; heading?: "Sun" | "Cloud" | "Rain" | "Storm"; allies?: boolean };

// The planning phase's pass window of a game on a Sailing quest, the ship in play, a hero and an ally, and an encounter deck of known cards.
function table({ deck, staging = [], heading = "Sun", allies = false }: Setup): Table {
  const built = seaTable({
    cards: [
      hero("aragorn", { threat: 9 }),
      ally("squire"),
      ship(DREAM_CHASER, "Dream-chaser"),
      definePrinted({ code: "qsail", name: "qsail", type: "quest", keywords: { sailing: true } }),
      definePrinted({ code: "s0", name: "s0", type: "treachery" }),
      definePrinted({ code: "s1", name: "s1", type: "treachery", keywords: { sailingSuccess: 1 } }),
      definePrinted({ code: PATROL_SHIP, name: "Patrol Ship", type: "enemy", traits: ["Corsair", "Ship"], attack: 3, defense: 2, health: 5, engagementCost: 41, threat: 2, keywords: { sailingSuccess: 1, boarding: 2 } }),
      definePrinted({ code: WALLS, name: "Walls of Umbar", type: "location", traits: ["Ocean", "Coastland"], threat: 2, questPoints: 3, keywords: { sailingSuccess: 1 } }),
      definePrinted({ code: RUDDER, name: "Broken Rudder", type: "treachery", keywords: { sailingSuccess: 1 } }),
    ],
    effects: [dreamChaser, ...COBAS.filter((effect) => effect.cardCode === RUDDER), ...CORSAIRS.filter((effect) => effect.cardCode === PATROL_SHIP || effect.cardCode === WALLS)],
    heroes: [{ code: "aragorn" }],
    allies: [{ code: DREAM_CHASER }, ...(allies ? [{ code: "squire" }] : [])],
    staging: staging.map((code) => ({ code })),
    encounter: deck,
    threat: 30,
  });
  let state = spawn(built.state, "qsail", { zone: "questStage" }, "B").state;
  state = { ...state, sea: { heading, headingCard: null, routes: state.sea?.routes ?? {} }, phase: "Planning", mode: "planning", boundaryPhase: "Planning", window: { kind: "pass" }, planningSeat: 0, passed: [], round: 1 };
  return { ...built, state };
}

const toQuest = (built: Table): ScenarioState => {
  let state = built.state;
  while (state.mode === "planning") state = send(state, { type: "Pass" }, built.ctx);
  return state;
};
const choose = (state: ScenarioState, built: Table, optionId: string): ScenarioState => send(state, { type: "Choose", optionId }, built.ctx);
// The test is over once the last symbol is answered; with no symbol to answer it waits for a Done.
const finishTest = (state: ScenarioState, built: Table): ScenarioState => (state.sea?.sailing?.step === "look" ? choose(state, built, "done") : state);
const threat = (state: ScenarioState): number => state.seats[0]?.threat ?? 0;
const discarded = (state: ScenarioState): string[] => state.encounterDiscard.map((id) => state.cards[id]?.code ?? "?");

describe("Patrol Ship's starred Forced effect (905402:A:3)", () => {
  it("905402:A:3 the first player cancels every Wheel symbol found, Patrol Ship's own too, and no shift is asked", () => {
    const built = table({ deck: [PATROL_SHIP, "s1", "s0"], heading: "Rain" });
    const held = send(toQuest(built), { type: "Commit", cardIds: [built.ids.dc!] }, built.ctx);
    // The test waits for the card's Forced effect before it counts the symbols: the first player chooses.
    expect(held.window).toMatchObject({ kind: "choose", seat: 0, options: ["stage", "cancel"] });
    expect(held.sea?.sailing).toMatchObject({ step: "forced" });
    const cancelled = choose(held, built, "cancel");
    expect(cancelled.sea?.sailing).toMatchObject({ step: "look" });
    const done = finishTest(cancelled, built);
    expect(headingOf(done)).toBe("Storm");
    expect(discarded(done)).toEqual([PATROL_SHIP, "s1"]);
  });

  it("905402:A:3 the first player adds it to the staging area instead: the symbols stand and it is not discarded", () => {
    const built = table({ deck: [PATROL_SHIP, "s1", "s0"], heading: "Rain" });
    const held = send(toQuest(built), { type: "Commit", cardIds: [built.ids.dc!] }, built.ctx);
    const staged = choose(held, built, "stage");
    expect(staged.staging.map((id) => staged.cards[id]?.code)).toContain(PATROL_SHIP);
    // Two symbols (its own and the other card's) are asked.
    expect(staged.sea?.sailing).toMatchObject({ step: "shift", left: 2 });
    const done = finishTest(choose(choose(staged, built, "shift"), built, "shift"), built);
    // The heading was Rain, shifted to Storm as the test opened, and two symbols bring it back to Cloud.
    expect(headingOf(done)).toBe("Cloud");
    expect(discarded(done)).toEqual(["s1"]);
  });

  it("905402:A:3 does nothing for a test that does not look at it", () => {
    const built = table({ deck: ["s1", "s0", PATROL_SHIP] });
    const asked = send(toQuest(built), { type: "Commit", cardIds: [built.ids.aragorn!] }, built.ctx);
    expect(asked.sea?.sailing).toMatchObject({ step: "shift", left: 1 });
  });
});

describe("Patrol Ship's engagement cost (905402:A:2)", () => {
  it("905402:A:2 after the heading shifts on-course Patrol Ship gets -40 engagement cost this round, not before", () => {
    const built = table({ deck: ["s1", "s0"], staging: [PATROL_SHIP], heading: "Rain" });
    const asked = send(toQuest(built), { type: "Commit", cardIds: [built.ids.aragorn!] }, built.ctx);
    const ship = built.ctx.cards.get(PATROL_SHIP)!;
    const cost = (state: ScenarioState): number => modifiedStat(state, state.cards[state.staging.find((id) => state.cards[id]?.code === PATROL_SHIP)!]!, "engagementCost", built.ctx.cards);
    expect(cost(asked)).toBe(ship.engagementCost);
    const shifted = finishTest(choose(asked, built, "shift"), built);
    expect(headingOf(shifted)).toBe("Rain");
    expect(cost(shifted)).toBe((ship.engagementCost ?? 0) - 40);
  });

  it("905402:A:2 a heading that does not shift on-course changes nothing", () => {
    const built = table({ deck: ["s1", "s0"], staging: [PATROL_SHIP], heading: "Rain" });
    const asked = send(toQuest(built), { type: "Commit", cardIds: [built.ids.aragorn!] }, built.ctx);
    const kept = finishTest(choose(asked, built, "keep"), built);
    const id = kept.staging.find((one) => kept.cards[one]?.code === PATROL_SHIP)!;
    expect(modifiedStat(kept, kept.cards[id]!, "engagementCost", built.ctx.cards)).toBe(built.ctx.cards.get(PATROL_SHIP)?.engagementCost);
  });
});

describe("Walls of Umbar (905404:A:1, 905404:A:2)", () => {
  it("905404:A:1 in the staging area it raises the threat of a player who commits an ally to the Sailing test, once for the commitment", () => {
    const built = table({ deck: ["s0", "s0", "s0"], staging: [WALLS], allies: true });
    const before = threat(toQuest(built));
    // The Forced effect is heard once the cards looked at have been answered (the table settles its events then).
    const asked = finishTest(send(toQuest(built), { type: "Commit", cardIds: [built.ids.squire!, built.ids.dc!] }, built.ctx), built);
    expect(threat(asked) - before).toBe(1);
    // A hero alone is no ally.
    const alone = finishTest(send(toQuest(built), { type: "Commit", cardIds: [built.ids.aragorn!] }, built.ctx), built);
    expect(threat(alone) - before).toBe(0);
  });

  it("905404:A:2 once the test that discards it ends each player raises their threat by 1 for each ally they committed to it", () => {
    const built = table({ deck: [WALLS, "s0", "s0"], allies: true });
    const before = threat(toQuest(built));
    const looked = send(toQuest(built), { type: "Commit", cardIds: [built.ids.squire!, built.ids.dc!] }, built.ctx);
    // The Walls' success symbol is the one asked; the threat is raised after the test, not before.
    expect(threat(looked) - before).toBe(0);
    const done = finishTest(choose(looked, built, "keep"), built);
    expect(threat(done) - before).toBe(2);
  });

  it("905404:A:2 a test that commits no ally raises nothing", () => {
    const built = table({ deck: [WALLS, "s0", "s0"], allies: true });
    const before = threat(toQuest(built));
    const looked = send(toQuest(built), { type: "Commit", cardIds: [built.ids.aragorn!] }, built.ctx);
    const done = finishTest(choose(looked, built, "keep"), built);
    expect(threat(done) - before).toBe(0);
  });
});

describe("Broken Rudder (905309:A:1, 905309:A:2)", () => {
  it("905309:A:1 each shift on-course a success symbol allows deals 1 damage to the attached Ship objective", () => {
    const built = table({ deck: ["s1", "s0"], heading: "Rain" });
    const rudder = spawn(built.state, RUDDER, { zone: "play", seat: 0 });
    const attached = { ...attachTo(rudder.state, rudder.id, built.ids.dc!) };
    const asked = send({ ...toQuestState(built, attached), }, { type: "Commit", cardIds: [built.ids.aragorn!] }, built.ctx);
    const shifted = finishTest(choose(asked, built, "shift"), built);
    expect(shifted.cards[built.ids.dc!]?.damage).toBe(1);
    // Keeping the heading deals none.
    const kept = finishTest(choose(asked, built, "keep"), built);
    expect(kept.cards[built.ids.dc!]?.damage).toBe(0);
  });

  it("905309:A:2 after the test that discards it ends it attaches to a Ship objective committed to the test", () => {
    const built = table({ deck: [RUDDER, "s0"] });
    const looked = send(toQuest(built), { type: "Commit", cardIds: [built.ids.dc!, built.ids.aragorn!] }, built.ctx);
    const done = finishTest(choose(looked, built, "keep"), built);
    const rudder = Object.values(done.cards).find((card) => card.code === RUDDER)!;
    expect(rudder.host).toBe(built.ids.dc);
    expect(discarded(done)).not.toContain(RUDDER);
  });

  it("905309:A:2 stays in the discard pile when no Ship objective was committed", () => {
    const built = table({ deck: [RUDDER, "s0"] });
    const looked = send(toQuest(built), { type: "Commit", cardIds: [built.ids.aragorn!] }, built.ctx);
    const done = finishTest(choose(looked, built, "keep"), built);
    expect(discarded(done)).toContain(RUDDER);
  });
});

// The same table with the attachment in place, one step before the quest commitment.
function toQuestState(built: Table, state: ScenarioState): ScenarioState {
  return toQuest({ ...built, state });
}

describe("the legal intents while a starred Forced effect waits", () => {
  it("offers the first player the choice of the card and nothing else", () => {
    const built = table({ deck: [PATROL_SHIP, "s1"], heading: "Rain" });
    const held = send(toQuest(built), { type: "Commit", cardIds: [built.ids.dc!] }, built.ctx);
    expect(legalIntents(held, built.ctx)).toEqual([{ type: "Choose", optionId: "stage" }, { type: "Choose", optionId: "cancel" }]);
  });
});
