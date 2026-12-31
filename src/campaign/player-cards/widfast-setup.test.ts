// Rules: rr.cost, rr.setup, rr.lasting-effects, rr.deckbuilding (data/rules/entries.json); ledger line 301002:A:1.
// Widfast's Setup through a real Setup, on the cards the app loads from the catalog (world.ts): every deck-legal Creature ally is offered, and the one taken costs 2 less in round 1 only.
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { describe, expect, it } from "vitest";

import { loadAnyScenario, loadCampaign } from "../../../scripts/data/load-scenarios.ts";
import { temporaryCatalog } from "../../../test/harness/temp-catalog.ts";
import { EFFECTS } from "../../effects/index.ts";
import { fixtureDefinition } from "../../rules/core/test-fixture.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import { legalIntents, reduce, startScenario, type ReduceContext } from "../../rules/engine/reduce.ts";
import { SIDE_CARDS } from "../../rules/families/sidequests/fixture.ts";
import { playCost } from "../../rules/player/attach.ts";
import { loadWorld } from "../world.ts";

const WIDFAST = "301002";
const GIMLI = "01004";
const FARAMIR = "01014";
const GUARDIAN = "02004";
const LANDROVAL = "02053";
const VASSAL = "02098";

const catalog = drizzle(new Database(temporaryCatalog(), { readonly: true }));

// The state of a one-player game that stops at Widfast's pick, with `deck` as the player deck.
function asked(deck: readonly string[]): { state: ScenarioState; ctx: ReduceContext } {
  const world = loadWorld(catalog, loadCampaign(), loadAnyScenario("passage-through-mirkwood"), EFFECTS, [WIDFAST, GIMLI, ...deck]);
  // The fixture quest brings two Creature stand-ins of its own, which are no cards of the catalog.
  const fixtures = [...SIDE_CARDS].filter(([, card]) => !card.traits.includes("Creature"));
  const ctx = { effects: EFFECTS, cards: new Map([...fixtures, ...world.cards]) };
  let state = startScenario({ seatCount: 1, seed: 4, threatModifier: 0, definition: fixtureDefinition(["stage"]), seats: [{ heroes: [WIDFAST, GIMLI], deck: [...deck] }], encounterDeck: [], questDeck: ["stage"] }, ctx);
  if (state.window?.kind === "mulligan") state = sent(state, { type: "Keep" }, ctx);
  return { state, ctx };
}

function sent(state: ScenarioState, intent: Parameters<typeof reduce>[1], ctx: ReduceContext): ScenarioState {
  const done = reduce(state, intent, ctx);
  if (!done.ok) throw new Error(`${intent.type} refused: ${done.reason}`);
  return done.state;
}

const codeOf = (state: ScenarioState, id: string): string => state.cards[id]?.code ?? "";
const picks = (state: ScenarioState, ctx: ReduceContext) => legalIntents(state, ctx).flatMap((intent) => (intent.type === "Choose" ? [intent] : []));
const offered = (state: ScenarioState, ctx: ReduceContext): string[] => picks(state, ctx).map((intent) => codeOf(state, intent.optionId)).sort();

// Passes (and commits nobody) until the planning actions of the round.
function toPlanning(from: ScenarioState, round: number, ctx: ReduceContext): ScenarioState {
  let state = from;
  for (let guard = 0; guard < 60 && !(state.round === round && state.phase === "Planning"); guard += 1) {
    const legal = legalIntents(state, ctx);
    // Otherwise the travel step is declined, or the quest commit takes a hero.
    const step = legal.find((intent) => intent.type === "Pass" || intent.type === "DeclineTravel");
    state = sent(state, step?.type === "Pass" || step?.type === "DeclineTravel" ? { type: step.type } : { type: "Commit", cardIds: state.seats[0]?.heroes.slice(0, 1) ?? [] }, ctx);
  }
  expect([state.round, state.phase]).toEqual([round, "Planning"]);
  return state;
}

const EVERY_CREATURE_ALLY = ["02004", "02053", "02075", "02077", "02098", "02119", "08059", "141006", "19031", "19033", "19061", "19146", "19148", "22113", "22117", "301011", "302040", "302041", "302042", "302045", "302046", "302047", "305148", "305149"];

describe("Widfast (301002:A:1) through a real Setup", () => {
  // Eagle of the North (19035) has the Encounter keyword, so no deck may hold it and its cost is a dash (hrd.encounter-keyword).
  it("301002:A:1 offers every deck-legal Creature ally of the catalog", () => {
    const { state, ctx } = asked(Array.from({ length: 12 }, () => FARAMIR));
    expect(offered(state, ctx)).toEqual(EVERY_CREATURE_ALLY);
  });

  it("301002:A:1 leaves out a title the deck holds at its limit, and no other", () => {
    const deck = [GUARDIAN, GUARDIAN, GUARDIAN, LANDROVAL, LANDROVAL, VASSAL, "302045", ...Array.from({ length: 8 }, () => FARAMIR)];
    const { state, ctx } = asked(deck);
    expect(offered(state, ctx)).toEqual(EVERY_CREATURE_ALLY.filter((code) => code !== GUARDIAN && code !== "302045"));
  });

  for (const [code, cost] of [[LANDROVAL, 5], [VASSAL, 1]] as const) {
    it(`301002:A:1 the taken ally (cost ${cost}) costs 2 less in round 1, never below 0, and its printed cost in round 2`, () => {
      const start = asked(Array.from({ length: 12 }, () => FARAMIR));
      const { ctx } = start;
      const pick = picks(start.state, ctx).find((intent) => codeOf(start.state, intent.optionId) === code);
      expect(pick).toBeDefined();
      const taken = pick?.optionId ?? "";
      const first = toPlanning(sent(start.state, pick ?? { type: "Pass" }, ctx), 1, ctx);
      expect(first.seats[0]?.hand).toContain(taken);
      expect(playCost(first, taken, 0, ctx)).toBe(Math.max(0, cost - 2));
      const other = first.seats[0]?.hand.find((id) => codeOf(first, id) === FARAMIR) ?? "";
      expect(playCost(first, other, 0, ctx)).toBe(4);
      const second = toPlanning(sent(first, { type: "Pass" }, ctx), 2, ctx);
      expect(playCost(second, taken, 0, ctx)).toBe(cost);
    });
  }

  it("301002:A:1 an ally of cost 1 is played in round 1 and no resource is paid", () => {
    const start = asked(Array.from({ length: 12 }, () => FARAMIR));
    const { ctx } = start;
    const pick = picks(start.state, ctx).find((intent) => codeOf(start.state, intent.optionId) === VASSAL);
    const taken = pick?.optionId ?? "";
    const first = toPlanning(sent(start.state, pick ?? { type: "Pass" }, ctx), 1, ctx);
    const played = sent(first, { type: "PlayCard", cardId: taken, payments: [] }, ctx);
    expect(played.cards[taken]?.zone).toBe("play");
  });
});

describe("A collection search by Trait loads the cards from the catalog", () => {
  it("301002:A:1 the Creature allies of Widfast and the Title attachments of Aragorn (306183) are loaded", () => {
    const loaded = (code: string) => [...loadWorld(catalog, loadCampaign(), loadAnyScenario("passage-through-mirkwood"), EFFECTS, [code]).cards.values()];
    expect(loaded("306183").some((card) => card.type === "attachment" && card.traits.includes("Title"))).toBe(true);
    expect(loaded("301002").filter((card) => card.type === "ally" && card.traits.includes("Creature"))).toHaveLength(EVERY_CREATURE_ALLY.length + 1);
  });
});
