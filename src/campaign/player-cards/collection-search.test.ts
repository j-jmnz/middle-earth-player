// Rules: rr.search, rr.attachment-cards, rr.deckbuilding, rr.setup (data/rules/entries.json); ledger lines 306183:A:2 and 506078:A:1.
// The searches of the collection on the cards the app loads from the catalog (world.ts): Aragorn's Setup, and the Farthing search with an ally held at its deck limit.
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { describe, expect, it } from "vitest";

import { loadAnyScenario, loadCampaign } from "../../../scripts/data/load-scenarios.ts";
import { resolveRecords, tableFromLayout } from "../../../test/harness/scene-kit.ts";
import { temporaryCatalog } from "../../../test/harness/temp-catalog.ts";
import { EFFECTS } from "../../effects/index.ts";
import { fixtureDefinition } from "../../rules/core/test-fixture.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import { spawn } from "../../rules/core/zones.ts";
import { reduce, startScenario, type ReduceContext } from "../../rules/engine/reduce.ts";
import { SIDE_CARDS } from "../../rules/families/sidequests/fixture.ts";
import { loadWorld } from "../world.ts";

const ARAGORN = "306183";
const ELESSAR = "306185";
const GIMLI = "01004";
const FARAMIR = "01014";
const GRIP = "302045";
const FANG = "302046";

const catalog = drizzle(new Database(temporaryCatalog(), { readonly: true }));
const cardsFor = (scenario: string, codes: readonly string[]) => loadWorld(catalog, loadCampaign(), loadAnyScenario(scenario), EFFECTS, codes).cards;

const offered = (state: ScenarioState): string[] => (state.window?.kind === "choose" ? state.window.options.filter((id) => state.cards[id] != null) : []);

function sent(state: ScenarioState, intent: Parameters<typeof reduce>[1], ctx: ReduceContext): ScenarioState {
  const done = reduce(state, intent, ctx);
  if (!done.ok) throw new Error(`${intent.type} refused: ${done.reason}`);
  return done.state;
}

describe("Aragorn's Setup (306183:A:2) through a real Setup", () => {
  it("306183:A:2 offers the Titles of cost 1 of the catalog, and the chosen one attaches to Aragorn", () => {
    const deck = Array.from({ length: 12 }, () => FARAMIR);
    const ctx = { effects: EFFECTS, cards: new Map([...SIDE_CARDS, ...cardsFor("passage-through-mirkwood", [ARAGORN, GIMLI, ...deck])]) };
    let state = startScenario({ seatCount: 1, seed: 4, threatModifier: 0, definition: fixtureDefinition(["stage"]), seats: [{ heroes: [ARAGORN, GIMLI], deck }], encounterDeck: [], questDeck: ["stage"] }, ctx);
    if (state.window?.kind === "mulligan") state = sent(state, { type: "Keep" }, ctx);
    state = sent(state, { type: "Choose", optionId: "attach" }, ctx);
    const titles = offered(state).map((id) => ctx.cards.get(state.cards[id]?.code ?? ""));
    expect(titles.length).toBeGreaterThan(1);
    for (const title of titles) expect([title?.type, title?.traits.includes("Title"), title?.cost], title?.name).toEqual(["attachment", true, 1]);
    const elessar = offered(state).find((id) => state.cards[id]?.code === ELESSAR) ?? "";
    const after = sent(state, { type: "Choose", optionId: elessar }, ctx);
    const aragorn = Object.values(after.cards).find((card) => card.code === ARAGORN);
    expect(after.cards[elessar]).toMatchObject({ zone: "play", host: aragorn?.id, controller: 0 });
  });
});

describe("The Farthing search of the collection (506078:A:1)", () => {
  // Grip and Fang have a deck limit of 1: one in hand takes that title out of the search, and no other.
  it("506078:A:1 does not offer an ally the player holds at its deck limit", () => {
    const made = tableFromLayout("the-mirror-of-galadriel", { seats: 1, phase: "Travel", deckOf: ["f0", "f0"] });
    const ctx = { ...made.ctx, cards: new Map([...made.ctx.cards, ...cardsFor("the-mirror-of-galadriel", [GRIP, FANG])]) };
    const held = spawn(made.state, GRIP, { zone: "hand", seat: 0 });
    let codes: string[] = [];
    resolveRecords(held.state, ctx, "506078", "travel", undefined, (state) => {
      if (state.window?.kind !== "choose") return "";
      if (state.window.options.includes("search")) return "search";
      codes = offered(state).map((id) => state.cards[id]?.code ?? "");
      return offered(state)[0] ?? "";
    });
    expect(codes).toContain(FANG);
    expect(codes).not.toContain(GRIP);
  });
});
