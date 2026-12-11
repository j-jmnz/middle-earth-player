import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../effects/index.ts";
import { printedOf } from "../rules/core/printed.ts";
import { expectOk } from "../rules/core/test-fixture.ts";
import { reduce, startScenario, type ReduceContext } from "../rules/engine/reduce.ts";
import { loadCampaign, loadScenario } from "../../scripts/data/load-scenarios.ts";
import { temporaryCatalog } from "../../test/harness/temp-catalog.ts";

import { buildStart } from "./start.ts";
import { dealtCodes, loadWorld } from "./world.ts";

// A player card's Setup can put a card no scenario deals into the encounter deck: Sméagol shuffles 2 copies of Stinker into it
// (21072:A:2), and Stinker names Gollum (21071:A:2). The world loads those cards with the deck, so the staging step can reveal it (issue #505: "Missing printed card 21071").
const SMEAGOL = "21072";
const STINKER = "21071";
const campaign = loadCampaign("mirkwood-paths");
const scenario = loadScenario("passage-through-mirkwood");
const catalog = drizzle(new Database(temporaryCatalog(), { readonly: true }));

describe("a player card's Setup", () => {
  it("deals Sméagol's Stinker into the encounter deck of a scenario that does not hold it, with its printed card", () => {
    const loadout = { ringBearer: null, seats: [{ heroes: [SMEAGOL, "01001", "01002"], deck: [] }] };
    const world = loadWorld(catalog, campaign, scenario, EFFECTS, dealtCodes(loadout));
    const start = buildStart({ campaign, scenario, seatCount: 1, seed: 3, threatModifier: 0, seats: loadout.seats, effects: EFFECTS });
    const ctx: ReduceContext = { effects: EFFECTS, cards: world.cards };
    // A hero's Setup resolves once the opening hand is kept (families/sidequests/setup.ts).
    let state = startScenario(start, ctx);
    for (let guard = 0; guard < 6 && state.window?.kind === "mulligan"; guard += 1) state = expectOk(reduce(state, { type: "Keep" }, ctx)).state;
    const stinkers = state.encounterDeck.filter((id) => state.cards[id]?.code === STINKER);
    expect(stinkers).toHaveLength(2);
    for (const id of stinkers) expect(printedOf(world.cards, state.cards[id]!.code).name).toBe("Stinker");
    // Stinker flips Sméagol to his enemy side, which the world loads too (21071:A:2).
    expect(world.cards.get("21073")).toMatchObject({ name: "Gollum", type: "enemy" });
  });
});
