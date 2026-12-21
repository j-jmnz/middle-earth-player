// Rules: rr.deckbuilding, rr.setup, rr.initial-threat-level (data/rules/entries.json); alep.faq-503069.
// The player cards of The Hobbit (A Long-extended Party, fan-made: docs/brief.md, Fan-made content) with a record of their own, each printed line tested from the words on the card
// (data/printed/player-cards.json, read against the publisher's pictures): Beyond the Original Bargain 503069:A:1 and A:2.
import { beforeAll, describe, expect, it } from "vitest";

import type { Effect } from "../../catalog/boundary.ts";
import { contractLimit, contrastingRules, deckRulesOf, deckSizeOfCodes, heroLimit, heroLimitOfCodes } from "../../catalog/deck-rules.ts";
import { deckSaveRefusal, type DeckSaveCard } from "../../catalog/deck-save.ts";
import { EFFECTS } from "../../effects/index.ts";
import { fixtureDefinition } from "../../rules/core/test-fixture.ts";
import { reduce, startScenario } from "../../rules/engine/reduce.ts";
import { loadAnyScenario, loadCampaign } from "../../../scripts/data/load-scenarios.ts";
import { loadoutProblems } from "../briefing.ts";
import { loadPrinted } from "../../../test/harness/catalog.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { definePrinted } from "../../rules/core/printed.ts";
import { starterBase } from "../../../test/scenarios/a-shadow-of-the-past/starter-scene.ts";

const BARGAIN = "503069";
const BOND = "22147";
const VOYAGE = "40047";
const WANDERER = "22074";
const HUNTERS = "22049";
const BURGLAR = "22024";
const ARAGORN = "01001";

let base: Awaited<ReturnType<typeof starterBase>>;

beforeAll(async () => {
  const starter = await starterBase();
  const cards = new Map([...starter.cards, ...(await loadPrinted([BARGAIN, ARAGORN]))]);
  cards.set("stage", definePrinted({ code: "stage", name: "Stage", type: "quest", questPoints: 5 }));
  base = { ...starter, cards };
});

const fact = (name: string, typeCode: string, sphereCode: string | null, deckLimit: number | null = null): DeckSaveCard => ({ name, typeCode, sphereCode, deckLimit, deckLegal: true, traits: null });
const facts = new Map<string, DeckSaveCard>([
  ["h1", fact("Hero One", "hero", "leadership")],
  ["h2", fact("Hero Two", "hero", "lore")],
  ["h3", fact("Hero Three", "hero", "spirit")],
  ["h4", fact("Hero Four", "hero", "tactics")],
  [BARGAIN, fact("Beyond the Original Bargain", "contract", "neutral", 1)],
  [BOND, fact("Bond of Friendship", "contract", "neutral", 1)],
  [VOYAGE, fact("A Perilous Voyage", "contract", "neutral", 1)],
  [WANDERER, fact("The Grey Wanderer", "contract", "neutral", 1)],
  [HUNTERS, fact("Forth, The Three Hunters!", "contract", "neutral", 1)],
  [BURGLAR, fact("The Burglar's Turn", "contract", "neutral", 1)],
]);
for (let index = 0; index < 120; index += 1) facts.set(`e${index}`, fact(`Event ${index}`, "event", ["leadership", "lore", "spirit", "tactics"][index % 4] ?? null, 3));
const events = (count: number) => Array.from({ length: count }, (_, index) => ({ code: `e${index}`, count: 1 }));
const contracts = (...codes: string[]) => codes.map((code) => ({ code, count: 1 }));
// The refusal of a deck of these heroes, contracts and `cards` events, under the rules the contracts' records print.
const refusal = (heroes: string[], held: string[], cards: number) => deckSaveRefusal(heroes, [...events(cards), ...contracts(...held)], facts, [], deckRulesOf(EFFECTS, held));

describe("Beyond the Original Bargain (503069:A:1)", () => {
  // "If you choose Beyond the Original Bargain as your contract, you can choose 2 additional contracts for this game. Each contract you choose must be different.": three different contracts are legal with
  // it in the deck; a fourth is not; without it a second contract is not; the same contract twice is not.
  lineSpec("503069:A:1", "Beyond the Original Bargain: it and 2 other different contracts are legal, a fourth is not", (effects) => {
    const rules = (...held: string[]) => deckRulesOf(effects, held);
    expect(contractLimit(rules(BARGAIN))).toBe(3);
    expect(contractLimit(rules(WANDERER))).toBe(1);
    const saved = (held: string[], cards = 50) => deckSaveRefusal(["h1"], [...events(cards), ...contracts(...held)], facts, [], rules(...held));
    expect(saved([BARGAIN])).toBeNull();
    expect(saved([BARGAIN, HUNTERS])).toBeNull();
    expect(saved([BARGAIN, HUNTERS, BURGLAR])).toBeNull();
    expect(saved([BARGAIN, HUNTERS, BURGLAR, WANDERER])).toMatchObject({ rule: "At most 3 contracts." });
    expect(saved([HUNTERS, BURGLAR])).toMatchObject({ rule: "At most one contract." });
    // One contract entry of two copies is the contract over the limit: the refusal names it.
    expect(deckSaveRefusal(["h1"], [...events(50), { code: HUNTERS, count: 2 }], facts, [], rules(HUNTERS))).toMatchObject({ cardCode: HUNTERS, rule: "At most one contract." });
    expect(deckSaveRefusal(["h1"], [...events(50), { code: BARGAIN, count: 1 }, { code: HUNTERS, count: 2 }], facts, [], rules(BARGAIN, HUNTERS))).toMatchObject({ rule: "Each contract must be different." });
  });

  // The rules of each contract apply to the deck: Forth, The Three Hunters! forbids allies; The Grey Wanderer allows one hero; the lowest hero limit holds.
  it("503069:A:1 the rules of every contract in the deck apply", () => {
    const withAlly = [...events(49), { code: "ally", count: 1 }];
    facts.set("ally", fact("An Ally", "ally", "leadership"));
    const held = [BARGAIN, HUNTERS];
    expect(deckSaveRefusal(["h1"], [...withAlly, ...contracts(...held)], facts, [], deckRulesOf(EFFECTS, held))).toMatchObject({ cardName: "An Ally" });
    const hero = [BARGAIN, WANDERER];
    expect(refusal(["h1", "h2"], hero, 50)).toMatchObject({ rule: "At most one hero." });
    expect(refusal(["h1"], hero, 50)).toBeNull();
    expect(heroLimit(deckRulesOf(EFFECTS, [BOND, WANDERER]))).toBe(1);
    expect(heroLimitOfCodes(EFFECTS, [BARGAIN, BOND, WANDERER])).toBe(1);
    expect(heroLimitOfCodes(EFFECTS, [BARGAIN, BOND])).toBe(4);
  });

  // alep.faq-503069: "Bond of Friendship and A Perilous Voyage cannot be combined with Beyond the Original Bargain since they have contrasting deckbuilding restrictions": exactly 50 cards against at least 100.
  it("503069:A:1 contracts that contrast cannot be combined", () => {
    expect(contrastingRules(deckRulesOf(EFFECTS, [BOND, VOYAGE]))).not.toBeNull();
    expect(refusal(["h1"], [BARGAIN, BOND, VOYAGE], 50)).toMatchObject({ rule: expect.stringContaining("cannot be combined") });
    expect(refusal(["h1"], [BARGAIN, BOND, VOYAGE], 120)).toMatchObject({ rule: expect.stringContaining("cannot be combined") });
    // Contracts whose rules agree are combined: the exact size and the sphere counts of Bond of Friendship hold with the Burglar's Turn (no attachments).
    expect(contrastingRules(deckRulesOf(EFFECTS, [BOND, BURGLAR]))).toBeNull();
    expect(deckSizeOfCodes(EFFECTS, [BARGAIN, VOYAGE])).toBe(100);
    expect(deckSizeOfCodes(EFFECTS, [BARGAIN])).toBeNull();
  });
});

describe("Beyond the Original Bargain (503069:A:2)", () => {
  // "Your starting threat is increased by 4.": Aragorn (12) starts at 16; the raise is part of the starting threat level.
  lineSpec("503069:A:2", "Beyond the Original Bargain: the starting threat is 4 higher", (effects: readonly Effect[]) => {
    const ctx = { effects, cards: base.cards };
    let state = startScenario({ seatCount: 1, seed: 4, threatModifier: 0, definition: fixtureDefinition(["stage"]), seats: [{ heroes: [ARAGORN], deck: [BARGAIN, ...Array.from({ length: 30 }, () => "01002")] }], encounterDeck: [], questDeck: ["stage"] }, ctx);
    for (let guard = 0; guard < 6 && state.window?.kind === "mulligan"; guard += 1) {
      const kept = reduce(state, { type: "Keep" }, ctx);
      if (kept.ok) state = kept.state;
    }
    expect(state.seats[0]?.threat).toBe(12 + 4);
  });
});

describe("Thorin's Company (503070:A:2)", () => {
  // "Setup: Search the top 13 cards of your deck, choose 2 allies among those cards and put them into play under your control. The total printed cost of cards you put into play in this way cannot exceed 6.": three allies of cost 3 are on top, so two enter play.
  lineSpec("503070:A:2", "Thorin's Company: 2 allies of the top 13 cards enter play, 6 cost in all", async (effects: readonly Effect[]) => {
    const cards = new Map([...base.cards, ...(await loadPrinted(["503070"]))]);
    for (const code of ["ally1", "ally2", "ally3"]) cards.set(code, definePrinted({ code, name: code, type: "ally", sphere: "neutral", cost: 3, willpower: 1, attack: 1, defense: 1, health: 1 }));
    const ctx = { effects, cards };
    let state = startScenario({ seatCount: 1, seed: 4, threatModifier: 0, definition: fixtureDefinition(["stage"]), seats: [{ heroes: [ARAGORN], deck: ["503070", "ally1", "ally2", "ally3", ...Array.from({ length: 30 }, () => "01002")] }], encounterDeck: [], questDeck: ["stage"] }, ctx);
    for (let guard = 0; guard < 12 && (state.window?.kind === "mulligan" || state.window?.kind === "choose"); guard += 1) {
      const step = state.window?.kind === "choose" ? reduce(state, { type: "Choose", optionId: state.window.options[0] ?? "" }, ctx) : reduce(state, { type: "Keep" }, ctx);
      if (step.ok) state = step.state;
      else break;
    }
    const allies = Object.values(state.cards).filter((card) => card.code.startsWith("ally") && card.zone === "play");
    expect(allies).toHaveLength(2);
  });
});

describe("Thorin's Company (503070:A:1)", () => {
  // "This contract cannot be chosen unless you are playing a scenario featuring [baggins] Bilbo Baggins." is checked at the briefing (src/campaign/briefing.ts): a scenario that deals no Baggins hero refuses it.
  it("503070:A:1 the briefing refuses the contract in a scenario with no Baggins hero and accepts it in The Hobbit", async () => {
    const cards = await loadPrinted(["503007", "131001", ARAGORN]);
    const worldOf = (scenarioId: string, campaignId: string) => ({ campaign: loadCampaign(campaignId), scenario: loadAnyScenario(scenarioId), effects: [], cards, sets: new Map() }) as never;
    const refused = (world: never) => loadoutProblems({ world, seatCount: 1, seats: [{ deckId: "d", heroes: [ARAGORN], deck: ["503070"] }], ringBearer: null } as never, []).problems.map((problem) => problem.rule);
    expect(refused(worldOf("alep-the-hobbit", "alep-standalone-scenarios"))).not.toContain("A scenario with Bilbo");
    expect(refused(worldOf("passage-through-mirkwood", "mirkwood-paths"))).toContain("A scenario with Bilbo");
    // The official saga scenarios grant Bilbo through sagaStart.hero (131001), not through the scenario's cards.
    expect(refused(worldOf("we-must-away-ere-break-of-day", "the-hobbit"))).not.toContain("A scenario with Bilbo");
  });
});
