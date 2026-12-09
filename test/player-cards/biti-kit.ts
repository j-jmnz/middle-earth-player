// Rules: rr.action, rr.cost, rr.limits, rr.attachment-cards, rr.shadow-effects, rr.search (data/rules/entries.json).
// The table kit of the player-card tests of Blood in the Isen (306182 to 306191): the stand-in cards, the table builder and the helpers the test files share. Importing it registers the `beforeAll` that loads the printed cards,
// so a test file imports it once, at the top.
import { beforeAll } from "vitest";

import type { Effect } from "../../src/catalog/boundary.ts";
import { definePrinted } from "../../src/rules/core/printed.ts";
import type { ScenarioState } from "../../src/rules/core/state.ts";
import { fixtureDefinition } from "../../src/rules/core/test-fixture.ts";
import { reduce, startScenario } from "../../src/rules/engine/reduce.ts";
import { SIDE_CARDS } from "../../src/rules/families/sidequests/fixture.ts";
import { starterBase } from "../scenarios/a-shadow-of-the-past/starter-scene.ts";
import { loadPrinted } from "../harness/catalog.ts";
import { type Run, type Scene, type Table, send } from "../harness/scene.ts";
import { offeredLater, playerTableFor } from "../harness/player-table.ts";

export { offeredLater };

export const GILRAEN = "306182";
export const ARAGORN = "306183";
export const EXCHANGE = "306184";
export const ELESSAR = "306185";
export const RENEWER = "306186";
export const ELENDILMIR = "306187";
export const ESTEL = "306188";
export const CHIEFTAIN = "306189";
export const COMPANION = "306190";
export const ANDURIL = "306191";
// Stand-in heroes: a Dúnedain, a Noble, a Gondor, a Ranger, one with no Trait, one with four (Dúnedain, Ranger, Gondor, Noble) and another Dúnedain.
export const DUNEDAIN = "dunedain";
export const DUNEDAIN2 = "dunedain2";
export const NOBLE = "noble";
export const GONDORIAN = "gondorian";
export const RANGER = "ranger";
export const PLAIN = "plain";
export const MANY = "many";
// Stand-in allies: a Gondor ally of Willpower 1 (the one that shares a Trait with a Gondor host), a Hobbit ally, a Dúnedain ally.
export const GALLY = "gally";
export const HALLY = "hally";
export const RALLY = "rally";
// Stand-in attachments: two Titles of cost 1 and one of cost 2 (the collection's candidates), a Title of cost 1 that only a Hobbit may take, an Item.
export const TITLE = "title";
export const TITLE_B = "titleb";
export const TITLE_TWO = "titletwo";
export const TITLE_HOBBIT = "titlehobbit";
export const ITEM = "item";
// Stand-in cards for A Fair Exchange: a unique ally with a twin of the same title in play, another unique ally, a non-unique ally of the hand, an event.
export const UNIQ = "uniq";
export const UNIQ_TWIN = "uniqtwin";
export const OTHER_UNIQ = "otheruniq";
export const UNIQ_THREE = "uniqthree";
export const LOCATION = "place";
export const CARD = "card";
export const EVENT = "ev";
// Enemies far from engagement or engaged: a Brute that attacks, and two treacheries as shadow cards (one that gives +3 Attack, one with no effect).
export const BRUTE = "brute";
export const IMMUNE_BRUTE = "immunebrute";
export const BOOST = "boost";
export const SHADE = "shade";
// Real Titles and allies the tests use: Chieftain's and The Renewer's sphere icons are tactics and lore; Steward of Gondor is a cost 2 Title.
export const STEWARD = "01026";
// Star Brooch: while its hero is engaged with an enemy, the hero gets +1 Willpower and its Willpower cannot be reduced (09013:A:2).
export const STAR_BROOCH = "09013";
// Lost in the Wild: a card of the hand that player card effects cannot discard (18026:A:1).
export const LOST_IN_THE_WILD = "18026";

export const boostShadow: Effect = { id: "boost:shadow:1", cardCode: BOOST, lines: ["fixture:A:1"], timing: "shadow", instructions: [{ verb: "ModifyStat", stat: "attack", amount: 3, until: "endOfAttack", target: "attacker" }] };

export let base: Awaited<ReturnType<typeof starterBase>>;
const built = playerTableFor(() => base);
// The Title only a Hobbit hero may take (a host restriction, checked as it enters play: rr.attachment-cards).
export const shireOnly: Effect = { id: "titlehobbit:constant:1", cardCode: TITLE_HOBBIT, lines: ["fixture:A:2"], timing: "constant", instructions: [{ verb: "AttachesTo", hosts: [{ type: "hero", control: "any", trait: "Hobbit" }] }] };
/** The table on the records and the stand-in shadow effect. */
export const table = (effects: readonly Effect[], scene: Scene = {}, resources = 6): Table => built([...effects, boostShadow, shireOnly], scene, resources);

beforeAll(async () => {
  const starter = await starterBase();
  const cards = new Map([...starter.cards, ...(await loadPrinted([GILRAEN, ARAGORN, EXCHANGE, ELESSAR, RENEWER, ELENDILMIR, ESTEL, CHIEFTAIN, COMPANION, ANDURIL, STEWARD, LOST_IN_THE_WILD, STAR_BROOCH]))]);
  const hero = (code: string, name: string, sphere: "leadership" | "tactics" | "spirit" | "lore", traits: string[]) => cards.set(code, definePrinted({ code, name, type: "hero", sphere, threat: 7, willpower: 2, attack: 2, defense: 2, health: 3, isUnique: true, traits }));
  hero(DUNEDAIN, "Dunedain Hero", "spirit", ["Dúnedain"]);
  hero(DUNEDAIN2, "Dunedain Twin", "lore", ["Dúnedain"]);
  hero(NOBLE, "Noble Hero", "leadership", ["Noble"]);
  hero(GONDORIAN, "Gondor Hero", "leadership", ["Gondor"]);
  hero(RANGER, "Ranger Hero", "tactics", ["Ranger"]);
  hero(PLAIN, "Plain Hero", "lore", []);
  hero(MANY, "Many Hero", "spirit", ["Dúnedain", "Ranger", "Gondor", "Noble"]);
  const ally = (code: string, name: string, cost: number, traits: string[], isUnique = false) => cards.set(code, definePrinted({ code, name, type: "ally", sphere: "lore", cost, willpower: 1, attack: 1, defense: 1, health: 3, isUnique, traits }));
  ally(GALLY, "Gondor Ally", 2, ["Gondor"]);
  ally(HALLY, "Hobbit Ally", 1, ["Hobbit"]);
  ally(RALLY, "Ranger Ally", 1, ["Ranger"]);
  ally(UNIQ, "Uniq One", 1, ["Dúnedain"], true);
  ally(UNIQ_TWIN, "Uniq One", 1, ["Dúnedain"]);
  ally(OTHER_UNIQ, "Uniq Two", 1, ["Dúnedain"], true);
  ally(UNIQ_THREE, "Uniq Three", 1, ["Dúnedain"], true);
  ally(CARD, "Card", 1, ["Hobbit"]);
  const title = (code: string, name: string, cost: number, sphere: "leadership" | "tactics" | "spirit" | "lore") => cards.set(code, definePrinted({ code, name, type: "attachment", sphere, cost, traits: ["Title"], deckLimit: 1 }));
  title(TITLE, "Title One", 1, "lore");
  title(TITLE_B, "Title Two", 1, "tactics");
  title(TITLE_TWO, "Title Costly", 2, "lore");
  title(TITLE_HOBBIT, "Title Shire", 1, "lore");
  cards.set(ITEM, definePrinted({ code: ITEM, name: "Item", type: "attachment", sphere: "lore", cost: 0, traits: ["Item"] }));
  cards.set(EVENT, definePrinted({ code: EVENT, name: "Event", type: "event", sphere: "lore", cost: 0 }));
  cards.set(BRUTE, definePrinted({ code: BRUTE, name: "Brute", type: "enemy", threat: 1, engagementCost: 50, attack: 2, defense: 0, health: 9 }));
  cards.set(IMMUNE_BRUTE, definePrinted({ code: IMMUNE_BRUTE, name: "Immune Brute", type: "enemy", threat: 1, engagementCost: 50, attack: 2, defense: 0, health: 9, keywords: { immuneToPlayerCardEffects: true } }));
  cards.set(LOCATION, definePrinted({ code: LOCATION, name: "Place", type: "location", threat: 1, questPoints: 3 }));
  cards.set(BOOST, definePrinted({ code: BOOST, name: "Boost", type: "treachery" }));
  cards.set(SHADE, definePrinted({ code: SHADE, name: "Shade", type: "treachery" }));
  base = { ...starter, cards };
});

export const used = (run: Run, tab: Table, cardId: string, effectId: string, payments?: { heroId: string; amount: number }[]): Run => send(run, { type: "Trigger", cardId, effectId, ...(payments ? { payments } : {}) }, tab.ctx);

// A game of the fixture quest as it starts: the heroes and the deck of one player, the opening hand kept so that the Setup lines of the heroes resolve.
export function started(effects: readonly Effect[], heroes: readonly string[], deck: readonly string[], seed = 4): { state: ScenarioState; ctx: { effects: readonly Effect[]; cards: typeof base.cards } } {
  return startedSeats(effects, [heroes], deck, seed);
}

// The same for several players: one list of heroes for each seat, each with the same deck.
export function startedSeats(effects: readonly Effect[], seats: readonly (readonly string[])[], deck: readonly string[], seed = 4): { state: ScenarioState; ctx: { effects: readonly Effect[]; cards: typeof base.cards } } {
  const ctx = { effects: [...effects, shireOnly], cards: new Map([...SIDE_CARDS, ...base.cards]) };
  let state = startScenario({ seatCount: seats.length === 1 ? 1 : 2, seed, threatModifier: 0, definition: fixtureDefinition(["stage"]), seats: seats.map((heroes) => ({ heroes: [...heroes], deck: [...deck] })), encounterDeck: [], questDeck: ["stage"] }, ctx);
  for (let guard = 0; guard < 12 && state.window?.kind === "mulligan"; guard += 1) {
    const kept = reduce(state, { type: "Keep" }, ctx);
    if (kept.ok) state = kept.state;
  }
  return { state, ctx };
}
