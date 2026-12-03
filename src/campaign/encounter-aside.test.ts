import { beforeAll, describe, expect, it } from "vitest";

import { EFFECTS } from "../effects/index.ts";
import type { PrintedCard } from "../rules/core/printed.ts";
import { startScenario, type ReduceContext } from "../rules/engine/reduce.ts";
import { loadPrinted } from "../../test/harness/catalog.ts";
import { loadAnyScenario, loadCampaign } from "../../scripts/data/load-scenarios.ts";

import { loadoutOf } from "./briefing.ts";
import { buildStart } from "./start.ts";
import type { World } from "./world.ts";

// Rules: hrd.encounter-keyword (data/rules/entries.json).
// "Player cards with the encounter keyword cannot be included in any player's deck ... Instead, when setting up a scenario, each player may set up
// to 3 cards with the encounter keyword aside": a deck keeps them in its side deck, and the setup sets them aside for Ranger Summons (09007) and
// Flight of the Eagles (19032) to shuffle into the encounter deck (issue 384).
const ARAGORN = "01001";
const BERAVOR = "01012";
const FILLER = "01030";
const RANGER = "09015";
const EAGLE = "19035";

const campaign = loadCampaign("shadows-of-mirkwood");
const scenario = loadAnyScenario("the-hunt-for-gollum");

let cards: ReadonlyMap<string, PrintedCard>;
beforeAll(async () => {
  cards = await loadPrinted([ARAGORN, BERAVOR, FILLER, RANGER, EAGLE]);
});

const world = (): World => ({ campaign, scenario, effects: EFFECTS, cards, sets: new Map() });
const deck = (extra: readonly string[] = []) => [...Array.from({ length: 12 }, () => FILLER), ...extra];

// The set-aside cards of each seat after the setup, by code.
function setAsideBySeat(side: readonly [readonly string[]] | readonly [readonly string[], readonly string[]], decks: readonly (readonly string[])[] = []): string[][] {
  const seatCount = side.length;
  const seats = side.map((one, index) => ({ deckId: `d${index}`, heroes: [index === 0 ? ARAGORN : BERAVOR], deck: decks[index] ?? deck(), side: one }));
  const loadout = loadoutOf({ world: world(), seatCount, seats, ringBearer: null });
  const start = buildStart({ campaign, scenario, seatCount, seed: 1, threatModifier: 0, seats: loadout, effects: EFFECTS, mode: "standalone" });
  const ctx: ReduceContext = { effects: EFFECTS, cards };
  const state = startScenario(start, ctx);
  return seats.map((_, index) => state.setAside.map((id) => state.cards[id]).filter((card) => card?.owner === index && (card.code === RANGER || card.code === EAGLE)).map((card) => card?.code ?? "").toSorted());
}

describe("hrd.encounter-keyword: the side deck's cards with the Encounter keyword are set aside at the setup", () => {
  it("sets aside each player's own Rangers of the North and Eagles of the North from the side deck, in a two-handed game", () => {
    expect(setAsideBySeat([[RANGER, RANGER, FILLER], [EAGLE, EAGLE]])).toEqual([[RANGER, RANGER], [EAGLE, EAGLE]]);
  });

  it("sets aside at most 3 for a player, the deck's own copies counted first", () => {
    expect(setAsideBySeat([[RANGER, RANGER, RANGER, EAGLE, EAGLE]])).toEqual([[RANGER, RANGER, RANGER]]);
    expect(setAsideBySeat([[EAGLE, EAGLE]], [deck([RANGER, RANGER])])).toEqual([[RANGER, RANGER, EAGLE]]);
  });
});
