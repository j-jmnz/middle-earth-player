// Rules: alep.faq-503071, alep.faq-the-hobbit-master-burglar-setup, alep.faq-the-hobbit-master-burglar-deck, rr.setup, rr.initial-threat-level (data/rules/entries.json).
// Master Burglar's unlock (503071:A:2): the player states the win ("I won The Hobbit with 10 or more boons in play") and chooses the starting hero; the Setup deals the card from the collection onto it
// before Messenger of the King resolves, and its -1 threat cost lowers the starting threat. A seat that sets nothing deals as it always did.
import { beforeAll, describe, expect, it } from "vitest";

import { EFFECTS } from "../../../effects/index.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { startScenario } from "../../../rules/engine/reduce.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import { loadPrinted } from "../../../../test/harness/catalog.ts";
import { hobbitWorld } from "../../../../test/scenarios/alep-the-hobbit/game.ts";

import { checklistPlan, loadoutOf, loadoutProblems, storedSeat, type BriefingSeat } from "../../briefing.ts";
import { MASTER_BURGLAR } from "../../loadout.ts";
import { emptyLog } from "../../log.ts";
import { dealtLoadoutSchema, storedLoadoutSchema } from "../../save.ts";
import { contextOf } from "../../session.ts";
import { parseStandaloneLoadout, standaloneBriefing, standaloneStart, type StandaloneLoadout } from "../../standalone.ts";
import { dealtCodes, type World } from "../../world.ts";

const cycle = loadCampaign("alep-standalone-scenarios");
const hobbit = loadAnyScenario("alep-the-hobbit");
const BILBO = "503007";
const HEROES = ["q1", "q2", "q3"];
const DECK = Array.from({ length: 30 }, () => "filler");

let world: World;
beforeAll(async () => {
  const made = await hobbitWorld("strong");
  // The Games' stand-in heroes share one title (they spell any riddle); the briefing refuses two heroes of one title, so each takes its own here.
  for (const code of HEROES) {
    const card = made.cards.get(code);
    if (card) made.cards.set(code, { ...card, name: `Stand-in ${code}` });
  }
  world = { campaign: cycle, scenario: hobbit, effects: EFFECTS, cards: made.cards, sets: new Map() };
});

const seat = (masterBurglar?: string): BriefingSeat => ({ deckId: "d", heroes: HEROES, deck: DECK, ...(masterBurglar ? { masterBurglar } : {}) });
const input = (...seats: BriefingSeat[]) => ({ world, seatCount: seats.length as 1 | 2, seats, ringBearer: null });
const loadout = (masterBurglar?: string): StandaloneLoadout => ({ scenarioId: hobbit.id, difficulty: "Normal", seats: [storedSeat(seat(masterBurglar))], ringBearer: null });
const opened = (masterBurglar?: string): ScenarioState => startScenario(standaloneStart(world, 1, loadout(masterBurglar), 7), contextOf(world));
const attached = (state: ScenarioState) => Object.values(state.cards).filter((card) => card.code === MASTER_BURGLAR);

describe("Master Burglar at the Setup (503071:A:2)", () => {
  it("503071:A:2 attaches a copy from the collection to the chosen starting hero, before any deck card is drawn", () => {
    const state = opened("q2");
    const copies = attached(state);
    expect(copies).toHaveLength(1);
    const host = Object.values(state.cards).find((card) => card.code === "q2");
    expect(copies[0]?.host).toBe(host?.id);
    expect(host?.attachments).toContain(copies[0]?.id);
    expect(copies[0]?.zone).toBe("play");
    expect(copies[0]?.controller).toBe(0);
    // The deck still holds only its own cards: the copy is not one of them.
    expect(state.seats[0]?.deck.length ?? 0).toBeGreaterThan(0);
    expect(Object.values(state.cards).filter((card) => card.code === "filler")).toHaveLength(DECK.length);
  });

  it("503071:A:2 lowers the starting threat by 1 (the -1 threat cost) and gives +2 Willpower to the hero", () => {
    const without = opened();
    const withIt = opened("q2");
    expect(withIt.seats[0]?.threat).toBe((without.seats[0]?.threat ?? 0) - 1);
    const ctx = contextOf(world);
    const willpower = (state: ScenarioState) => {
      const synced = syncConstants(state, ctx);
      return modifiedStat(synced, Object.values(synced.cards).find((card) => card.code === "q2")!, "willpower", world.cards);
    };
    expect(willpower(withIt)).toBe(willpower(without) + 2);
  });

  it("503071:A:2 is the same game as before for a seat that sets nothing", () => {
    expect(attached(opened())).toHaveLength(0);
    expect(opened()).toEqual(opened());
    const seats = loadoutOf(input(seat()));
    expect(seats[0]).not.toHaveProperty("attachments");
    expect(storedSeat(seat())).not.toHaveProperty("masterBurglar");
    expect(dealtCodes(loadout())).not.toContain(MASTER_BURGLAR);
  });

  it("503071:A:2 asks for the card when a seat uses it, so the world loads it", () => {
    expect(dealtCodes(loadout("q2"))).toContain(MASTER_BURGLAR);
  });

  it("503071:A:2 is refused on Bilbo Baggins of the Baggins sphere", () => {
    const bilbo: BriefingSeat = { deckId: "d", heroes: [BILBO, ...HEROES.slice(0, 2)], deck: DECK, masterBurglar: BILBO };
    const { problems } = loadoutProblems(input(bilbo), []);
    expect(problems.map((problem) => problem.rule)).toContain("Master Burglar goes on a printed hero");
  });

  it("503071:A:2 is refused on a hero the seat does not start with, as a Messenger of the King hero is put into play later", () => {
    const { problems } = loadoutProblems(input(seat("q9")), []);
    expect(problems.map((problem) => problem.rule)).toContain("Master Burglar goes on a printed hero");
    expect(standaloneBriefing({ ...input(seat("q9")), difficulty: "Normal" }).dealable).toBe(false);
  });

  it("503071:A:2 passes the briefing for a printed hero", () => {
    expect(loadoutProblems(input(seat("q3")), []).problems.map((problem) => problem.rule)).not.toContain("Master Burglar goes on a printed hero");
  });
});

describe("The loadout field", () => {
  it("503071:A:2 an old loadout without the field still parses, and one with it round-trips", () => {
    const old = { scenarioId: hobbit.id, difficulty: "Normal", seats: [{ deckId: "d", heroes: HEROES, deck: DECK, side: [] }], ringBearer: null };
    expect(dealtLoadoutSchema.safeParse(old).success).toBe(true);
    expect(storedLoadoutSchema.safeParse({ ...old, choices: [], acceptPenalty: false }).success).toBe(true);
    const set = { ...old, seats: [{ ...old.seats[0], masterBurglar: "q2" }] };
    expect(parseStandaloneLoadout(set)?.seats[0]?.masterBurglar).toBe("q2");
    expect(storedLoadoutSchema.parse({ ...set, choices: [], acceptPenalty: false }).seats[0]?.masterBurglar).toBe("q2");
    expect(parseStandaloneLoadout(old)?.seats[0]).not.toHaveProperty("masterBurglar");
  });
});

describe("Master Burglar in a campaign briefing", () => {
  it("503071:A:2 reaches the campaign start as an attachment on the chosen hero", async () => {
    const campaign = loadCampaign("angmar-awakened");
    const scenario = loadAnyScenario(campaign.scenarios[0] ?? "");
    const cards = await loadPrinted(["01011", "01012", MASTER_BURGLAR]);
    const here: World = { campaign, scenario, effects: EFFECTS, cards, sets: new Map() };
    const seats: BriefingSeat[] = [{ deckId: "d", heroes: ["01011", "01012"], deck: [], masterBurglar: "01012" }];
    const plan = checklistPlan({ world: here, log: emptyLog(1), seatCount: 1, seats, ringBearer: null, difficulty: "Normal" });
    expect(plan.seats[0]?.attachments).toEqual([{ host: "01012", code: MASTER_BURGLAR }]);
    const none = checklistPlan({ world: here, log: emptyLog(1), seatCount: 1, seats: [{ ...seats[0]!, masterBurglar: undefined }], ringBearer: null, difficulty: "Normal" });
    expect(none.seats[0]?.attachments ?? []).toEqual([]);
  });
});
