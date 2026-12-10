// Rules: rr.response, rr.action, rr.cost, rr.limits, rr.discard-pile-and-victory-display (data/rules/entries.json).
// The table kit of the player-card tests of The Glittering Caves (304101 to 304110): the stand-in cards, the table builder and the helpers the test files share. Importing it registers the `beforeAll` that loads the printed cards,
// so a test file imports it once, at the top.
import { beforeAll } from "vitest";

import type { Effect } from "../../src/catalog/boundary.ts";
import { definePrinted } from "../../src/rules/core/printed.ts";
import { starterBase } from "../scenarios/a-shadow-of-the-past/starter-scene.ts";
import { loadPrinted } from "../harness/catalog.ts";
import { type Table } from "../harness/scene.ts";
import { offeredLater, playerTableFor, used } from "../harness/player-table.ts";

export { offeredLater, used };

export const GAERONEL = "304101";
export const GLORFINDEL = "304102";
export const LOOKOUT = "304103";
export const BALIN = "304104";
export const SUPPLIES = "304105";
export const LAY = "304106";
export const SPIRIT = "304107";
export const RELIC = "304108";
export const ONWARD = "304109";
export const LEGACY = "304110";
// Real cards the tests use: Steward of Gondor adds 2 resources to its hero (a player card effect); Dwarf Pipe answers a card discarded from a deck; Stalwart plays an attachment from the discard pile.
export const STEWARD = "01026";
export const PIPE = "17007";
export const STALWART = "10165";
// Hunter of Lamedon reveals the top card of the deck and discards it unless it is an Outlands card: the card is picked from the top, then discarded from the top.
export const HUNTER = "05014";
/** A stand-in encounter treasure (an encounter card that adds resources to a hero). */
export const ENC_GIFT = "304199";
// Errand-rider moves a resource between heroes; Resourceful gives its host 1 additional resource when it collects; Amarthiúl does so with 2 enemies engaged with its controller.
export const ERRAND = "05003";
export const RESOURCEFUL = "04062";
export const AMARTHIUL = "10115";
// Stand-ins. Heroes: a Noldor of Spirit, a Dwarf of Leadership, a Warrior of Tactics, one with no trait. Allies: a Noldor of cost 1, a Noldor of cost 2 (unique), a Noldor of cost 3, a Dwarf of cost 2, a Hobbit of cost 1.
// Cards: an event, an attachment, a hero card for the discard pile. Enemies: a unique Brute and a non-unique Grunt, far from engagement.
export const NOLDOR = "noldor";
export const DWARF = "dwarf";
export const WARRIOR = "warrior";
export const PLAIN = "plain";
export const ELFLING = "elfling";
export const ELDER = "elder";
export const LORD = "lord";
export const DELVER = "delver";
export const HOBBIT = "hobbitally";
export const EVENT = "ev";
export const TRINKET = "trinket";
export const FALLEN = "fallen";
export const BRUTE = "brute";
export const GRUNT = "grunt";
// Stand-in events: Delve discards the top 3 cards of the player's deck (one effect that discards several cards), Purge discards an ally.
export const DELVE = "delve";
export const PURGE = "purge";
// Stand-in events that discard from a deck below the top: Bottom discards the bottom card, Search picks a card of the deck and discards it, Twins discards the copies of an ally of the discard pile from the deck.
export const BOTTOM = "bottom";
export const SEARCH = "search";
export const TWINS = "twins";
// Stand-in events that put an ally into play: Putin from the hand, Raise from the discard pile.
export const PUTIN = "putin";
export const RAISE = "raise";
const standIns: readonly Effect[] = [
  { id: "delve:action:1", cardCode: DELVE, lines: ["fixture:A:1"], timing: "action", instructions: [{ verb: "DiscardFromDeck", amount: 3 }] },
  { id: "bottom:action:1", cardCode: BOTTOM, lines: ["fixture:A:3"], timing: "action", instructions: [{ verb: "DiscardBottom" }] },
  { id: "search:action:1", cardCode: SEARCH, lines: ["fixture:A:4"], timing: "action", instructions: [{ verb: "Pick", pick: { type: "card", control: "you", from: "deck" } }, { verb: "DiscardPicked" }] },
  { id: "twins:action:1", cardCode: TWINS, lines: ["fixture:A:5"], timing: "action", instructions: [{ verb: "Pick", pick: { type: "ally", control: "you", from: "discard" } }, { verb: "DiscardCopiesFromDeck", of: "picked" }] },
  { id: "putin:action:1", cardCode: PUTIN, lines: ["fixture:A:6"], timing: "action", instructions: [{ verb: "Pick", pick: { type: "card", control: "you", from: "hand", cardType: "ally" } }, { verb: "PutIntoPlay", card: "picked" }] },
  { id: "raise:action:1", cardCode: RAISE, lines: ["fixture:A:7"], timing: "action", instructions: [{ verb: "Pick", pick: { type: "card", control: "you", from: "discard", cardType: "ally" } }, { verb: "PutIntoPlay", card: "picked" }] },
  { id: "purge:action:1", cardCode: PURGE, lines: ["fixture:A:2"], timing: "action", instructions: [{ verb: "Pick", pick: { type: "ally", control: "any" } }, { verb: "Discard", target: { kind: "picked" } }] },
];

export let base: Awaited<ReturnType<typeof starterBase>>;
const built = playerTableFor(() => base);
/** The table on the records and the stand-in events. */
export const table = (effects: readonly Effect[], scene: Parameters<typeof built>[1] = {}, resources = 6): Table => built([...effects, ...standIns], scene, resources);

beforeAll(async () => {
  const starter = await starterBase();
  const cards = new Map([...starter.cards, ...(await loadPrinted([GAERONEL, GLORFINDEL, LOOKOUT, BALIN, SUPPLIES, LAY, SPIRIT, RELIC, ONWARD, LEGACY, STEWARD, PIPE, STALWART, HUNTER, ERRAND, RESOURCEFUL, AMARTHIUL]))]);
  const hero = (code: string, name: string, sphere: "leadership" | "tactics" | "spirit" | "lore", traits: string[]) => cards.set(code, definePrinted({ code, name, type: "hero", sphere, threat: 7, willpower: 1, attack: 1, defense: 1, health: 3, isUnique: true, traits }));
  hero(NOLDOR, "Noldor Hero", "spirit", ["Noldor"]);
  hero(DWARF, "Dwarf Hero", "leadership", ["Dwarf"]);
  hero(WARRIOR, "Warrior Hero", "tactics", ["Warrior"]);
  hero(PLAIN, "Plain Hero", "lore", []);
  const ally = (code: string, name: string, cost: number, traits: string[], isUnique = false) => cards.set(code, definePrinted({ code, name, type: "ally", sphere: "lore", cost, willpower: 1, attack: 1, defense: 1, health: 2, isUnique, traits }));
  ally(ELFLING, "Elfling", 1, ["Noldor"]);
  ally(ELDER, "Elder", 2, ["Noldor"], true);
  ally(LORD, "Lord", 3, ["Noldor"]);
  ally(DELVER, "Delver", 2, ["Dwarf"]);
  ally(HOBBIT, "Hobbit Ally", 1, ["Hobbit"]);
  cards.set(DELVE, definePrinted({ code: DELVE, name: "Delve", type: "event", sphere: "neutral", cost: 0 }));
  for (const code of [BOTTOM, SEARCH, TWINS, PUTIN, RAISE]) cards.set(code, definePrinted({ code, name: code, type: "event", sphere: "neutral", cost: 0 }));
  cards.set(ENC_GIFT, definePrinted({ code: ENC_GIFT, name: "Encounter Gift", type: "location", encounterSet: "Test", questPoints: 1, threat: 1 }));
  cards.set(PURGE, definePrinted({ code: PURGE, name: "Purge", type: "event", sphere: "neutral", cost: 0 }));
  cards.set(EVENT, definePrinted({ code: EVENT, name: "Event", type: "event", sphere: "lore", cost: 0 }));
  cards.set(TRINKET, definePrinted({ code: TRINKET, name: "Trinket", type: "attachment", sphere: "lore", cost: 0, traits: ["Item"] }));
  cards.set(FALLEN, definePrinted({ code: FALLEN, name: "Fallen", type: "hero", sphere: "lore", threat: 7, willpower: 1, attack: 1, defense: 1, health: 3, isUnique: true }));
  cards.set(BRUTE, definePrinted({ code: BRUTE, name: "Brute", type: "enemy", threat: 1, engagementCost: 50, attack: 2, defense: 0, health: 9, isUnique: true }));
  cards.set(GRUNT, definePrinted({ code: GRUNT, name: "Grunt", type: "enemy", threat: 1, engagementCost: 50, attack: 2, defense: 0, health: 9 }));
  base = { ...starter, cards };
});



