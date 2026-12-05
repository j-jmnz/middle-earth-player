// Rules: rr.attachment-cards, rr.restricted, rr.modifiers, rr.response, rr.action, rr.cost, rr.refresh-phase, rr.triggered-ability
// (data/rules/entries.json).
// The Mûmakil attachments, each printed line tested from the words on the card: Dwarf Pipe 17007:A:1 and A:2, Kahliel's Headdress
// 17010:A:1, A:2 and A:3. The lines are the text of data/cards (data/printed holds no ledger for this pack), so every intent goes through
// sendUnledgered.
import { beforeAll, describe, expect, it } from "vitest";

import type { Effect } from "../../catalog/boundary.ts";
import { EFFECTS } from "../../effects/index.ts";
import { definePrinted } from "../../rules/core/printed.ts";
import { updateCard } from "../../rules/core/state.ts";
import { discardFromDeck } from "../../rules/families/deck/moves.ts";
import { starterBase } from "../../../test/scenarios/a-shadow-of-the-past/starter-scene.ts";
import { loadPrinted } from "../../../test/harness/catalog.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { begin, idsOf, type Table } from "../../../test/harness/scene.ts";
import { choices, discarded, enter, hosts, play, playerTableFor, sendUnledgered, stat, triggers } from "../../../test/harness/player-table.ts";

const KAHLIEL = "17001";
const PIPE = "17007";
const HEADDRESS = "17010";
// Taking Initiative (The Redhorn Gate): "Action: Discard the top card of your deck. ...", a Leadership event of cost 0.
const INITIATIVE = "04002";
// Well-Equipped (Heirs of Númenor): "Action: Discard the top 2 cards of your deck. ...", a Spirit event of cost 1.
const WELL_EQUIPPED = "06116";
// Soldier of Erebor (The Ghost of Framsburg): "Action: Discard the top 3 cards from your deck to ready Soldier of Erebor."
const SOLDIER = "19085";
// Erebor Guard (The Sands of Harad), a Tactics ally of cost 4.
const GUARD = "16004";
// A stand-in encounter card, the source of an encounter effect that discards from a player's deck.
const MILL = "mill";
// Dwarven Axe (Core Set): "Attach to a hero. Restricted.", an attachment for Well-Equipped to discard.
const AXE = "01041";
// Cards with no text: Harad allies (Tactics and Lore), a Harad hero, Spirit Dwarf heroes and a Dwarf ally.
const HARAD = "harad";
const SCOUT = "harad-scout";
const HARAD_HERO = "harad-hero";
const DWARF_HERO = "dwarf-hero";
const DWARF_LORD = "dwarf-lord";
const DWARF = "dwarf";
const PAL = "pal";
const ALLY = "ally";

let base: Awaited<ReturnType<typeof starterBase>>;

const table = playerTableFor(() => base);

beforeAll(async () => {
  const starter = await starterBase();
  const cards = new Map([...starter.cards, ...(await loadPrinted([KAHLIEL, PIPE, HEADDRESS, INITIATIVE, WELL_EQUIPPED, SOLDIER, AXE, GUARD]))]);
  cards.set(HARAD, definePrinted({ code: HARAD, name: "Harad", type: "ally", sphere: "tactics", cost: 2, willpower: 1, attack: 1, defense: 1, health: 2, traits: ["Harad"] }));
  cards.set(SCOUT, definePrinted({ code: SCOUT, name: "Harad Scout", type: "ally", sphere: "lore", cost: 2, willpower: 1, attack: 1, defense: 1, health: 2, traits: ["Harad"] }));
  cards.set(HARAD_HERO, definePrinted({ code: HARAD_HERO, name: "Harad Hero", type: "hero", sphere: "tactics", threat: 8, willpower: 1, attack: 1, defense: 1, health: 4, traits: ["Harad"], isUnique: true }));
  cards.set(DWARF_HERO, definePrinted({ code: DWARF_HERO, name: "Dwarf Hero", type: "hero", sphere: "spirit", threat: 9, willpower: 1, attack: 1, defense: 1, health: 4, traits: ["Dwarf"], isUnique: true }));
  cards.set(DWARF_LORD, definePrinted({ code: DWARF_LORD, name: "Dwarf Lord", type: "hero", sphere: "spirit", threat: 9, willpower: 1, attack: 1, defense: 1, health: 4, traits: ["Dwarf"], isUnique: true }));
  cards.set(DWARF, definePrinted({ code: DWARF, name: "Dwarf", type: "ally", sphere: "spirit", cost: 1, willpower: 1, attack: 1, defense: 1, health: 2, traits: ["Dwarf"] }));
  cards.set(MILL, definePrinted({ code: MILL, name: "Mill", type: "treachery" }));
  base = { ...starter, cards };
});

describe("Dwarf Pipe (17007:A:1, A:2)", () => {
  // "Attach to a Dwarf character. Limit 1 per character.": the Dwarf hero and the Dwarf ally are offered; the Dwarf Lord, who holds a Pipe
  // already, and Kahliel (not a Dwarf) are not.
  lineSpec("17007:A:1", "Dwarf Pipe: Attach to a Dwarf character, limit 1 per character", (effects) => {
    const tab = table(effects, { heroes: [{ code: DWARF_HERO, seat: 0 }, { code: DWARF_LORD, seat: 0 }, { code: KAHLIEL, seat: 0 }], attached: [{ code: PIPE, host: DWARF_LORD }], allies: [{ code: DWARF, seat: 0 }], hand: [{ code: PIPE, seat: 0 }] });
    const pipe = tab.ids[PIPE]?.[1] ?? "";
    expect(hosts(tab, pipe)).toEqual([idsOf(tab, DWARF_HERO), idsOf(tab, DWARF)].sort());
    expect(play(begin(tab.state), tab, pipe, idsOf(tab, DWARF)).state.cards[pipe]?.host).toBe(idsOf(tab, DWARF));
  });

  // "Response: After a card is discarded from your deck, exhaust Dwarf Pipe to place that card on the bottom of your deck.": Taking
  // Initiative discards the top card of the deck; the Pipe is exhausted and that card goes to the bottom of the deck.
  lineSpec("17007:A:2", "Dwarf Pipe: exhaust it to put a card discarded from your deck on the bottom of the deck", (effects) => {
    const tab = table(effects, { heroes: [{ code: DWARF_HERO, seat: 0 }, { code: KAHLIEL, seat: 0 }], attached: [{ code: PIPE, host: DWARF_HERO }], hand: [{ code: INITIATIVE, seat: 0 }], playerDeck: [{ code: "card", seat: 0 }, { code: ALLY, seat: 0 }, { code: ALLY, seat: 0 }, { code: ALLY, seat: 0 }] });
    const [pipe, top] = [idsOf(tab, PIPE), idsOf(tab, "card")];
    let run = play(begin(tab.state), tab, idsOf(tab, INITIATIVE));
    expect(run.state.cards[top]?.zone).toBe("discard");
    expect(triggers(run.state, tab)).toContain("17007:response:1");
    run = sendUnledgered(run, { type: "Trigger", cardId: pipe, effectId: "17007:response:1" }, tab.ctx);
    expect(run.state.cards[pipe]?.exhausted).toBe(true);
    expect(run.state.cards[top]?.zone).toBe("deck");
    expect(run.state.seats[0]?.deck.at(-1)).toBe(top);
  });

  // "from your deck": the other player's Taking Initiative discards from his own deck, and the first player's Pipe is not offered.
  it("17007:A:2 Dwarf Pipe: not offered for a card discarded from another player's deck", () => {
    const tab = table(EFFECTS, { seats: 2, heroes: [{ code: DWARF_HERO, seat: 0 }, { code: KAHLIEL, seat: 1 }], attached: [{ code: PIPE, host: DWARF_HERO }], hand: [{ code: INITIATIVE, seat: 1 }], playerDeck: [{ code: "card", seat: 1 }, { code: ALLY, seat: 1 }, { code: ALLY, seat: 0 }] });
    const run = sendUnledgered(begin({ ...tab.state, activeSeat: 1 }), { type: "PlayCard", cardId: idsOf(tab, INITIATIVE), payments: [] }, tab.ctx);
    expect(run.state.cards[idsOf(tab, "card")]?.zone).toBe("discard");
    expect(triggers(run.state, tab)).not.toContain("17007:response:1");
  });

  // One effect discards 2 cards, one card at a time (ALeP 3.296; docs/scenarios/haradrim/the-mumakil.md, Readings): the Pipe is offered right
  // after the first card, while the second is still in the deck. Passing on it discards the second card and offers the Pipe for that one.
  it("17007:A:2 Dwarf Pipe: offered after each card discarded, before the next card is discarded", () => {
    const tab = table(EFFECTS, { heroes: [{ code: DWARF_HERO, seat: 0 }, { code: KAHLIEL, seat: 0 }], attached: [{ code: PIPE, host: DWARF_HERO }], hand: [{ code: WELL_EQUIPPED, seat: 0 }], playerDeck: [{ code: "card", seat: 0 }, { code: ALLY, seat: 0 }, { code: ALLY, seat: 0 }] });
    const pipe = idsOf(tab, PIPE);
    const [first, second] = begin(tab.state).state.seats[0]?.deck ?? [];
    const zones = (state: typeof tab.state) => [state.cards[first ?? ""]?.zone, state.cards[second ?? ""]?.zone];
    let run = play(begin(tab.state), tab, idsOf(tab, WELL_EQUIPPED));
    expect(zones(run.state)).toEqual(["discard", "deck"]);
    expect(triggers(run.state, tab)).toEqual(["17007:response:1"]);
    expect(run.state.deckDiscard?.left).toBe(1);
    run = sendUnledgered(run, { type: "Pass" }, tab.ctx);
    expect(zones(run.state)).toEqual(["discard", "discard"]);
    expect(triggers(run.state, tab)).toEqual(["17007:response:1"]);
    expect(run.state.deckDiscard?.left).toBe(0);
    run = sendUnledgered(run, { type: "Trigger", cardId: pipe, effectId: "17007:response:1" }, tab.ctx);
    expect(run.state.seats[0]?.deck.at(-1)).toBe(second);
    expect(run.state.cards[first ?? ""]?.zone).toBe("discard");
    expect(run.state.deckDiscard).toBeUndefined();
  });

  // Used on the first card, the Pipe is exhausted: the second card is discarded with no offer.
  it("17007:A:2 Dwarf Pipe: used on the first card, the next card is still discarded", () => {
    const tab = table(EFFECTS, { heroes: [{ code: DWARF_HERO, seat: 0 }, { code: KAHLIEL, seat: 0 }], attached: [{ code: PIPE, host: DWARF_HERO }], hand: [{ code: WELL_EQUIPPED, seat: 0 }], playerDeck: [{ code: "card", seat: 0 }, { code: ALLY, seat: 0 }, { code: ALLY, seat: 0 }] });
    const [first, second] = begin(tab.state).state.seats[0]?.deck ?? [];
    let run = play(begin(tab.state), tab, idsOf(tab, WELL_EQUIPPED));
    run = sendUnledgered(run, { type: "Trigger", cardId: idsOf(tab, PIPE), effectId: "17007:response:1" }, tab.ctx);
    expect(run.state.seats[0]?.deck.at(-1)).toBe(first);
    expect(run.state.cards[second ?? ""]?.zone).toBe("discard");
    expect(triggers(run.state, tab)).not.toContain("17007:response:1");
    expect(run.state.deckDiscard).toBeUndefined();
  });

  // The effect goes on after the last card: Well-Equipped's "You may attach 1 attachment card discarded by this effect" offers the
  // Dwarven Axe it discarded, as it does with no Pipe in play.
  it("17007:A:2 Dwarf Pipe: the effect reads the cards it discarded once the last one is discarded", () => {
    const scene = (withPipe: boolean) => table(EFFECTS, { heroes: [{ code: DWARF_HERO, seat: 0 }, { code: KAHLIEL, seat: 0 }], attached: withPipe ? [{ code: PIPE, host: DWARF_HERO }] : [], hand: [{ code: WELL_EQUIPPED, seat: 0 }], playerDeck: [{ code: AXE, seat: 0 }, { code: ALLY, seat: 0 }, { code: ALLY, seat: 0 }] });
    const plain = scene(false);
    const expected = choices(play(begin(plain.state), plain, idsOf(plain, WELL_EQUIPPED)).state, plain);
    expect(expected.length).toBeGreaterThan(0);
    const tab = scene(true);
    let run = play(begin(tab.state), tab, idsOf(tab, WELL_EQUIPPED));
    expect(choices(run.state, tab)).toEqual([]);
    run = sendUnledgered(run, { type: "Pass" }, tab.ctx);
    run = sendUnledgered(run, { type: "Pass" }, tab.ctx);
    expect(choices(run.state, tab)).toEqual(expected);
  });

  // A cost that discards 3 cards (Soldier of Erebor, 19085:A:1) goes one card at a time too, and its effect waits for the last card:
  // the Soldier readies only then.
  it("17007:A:2 Dwarf Pipe: offered after each card a cost discards, and the effect resolves after the last", () => {
    const made = table(EFFECTS, { heroes: [{ code: DWARF_HERO, seat: 0 }, { code: KAHLIEL, seat: 0 }], attached: [{ code: PIPE, host: DWARF_HERO }], allies: [{ code: SOLDIER, seat: 0 }], playerDeck: [{ code: "card", seat: 0 }, { code: ALLY, seat: 0 }, { code: ALLY, seat: 0 }, { code: ALLY, seat: 0 }] });
    const soldier = idsOf(made, SOLDIER);
    const tab = { ...made, state: updateCard(made.state, soldier, { exhausted: true }) };
    const deck = begin(tab.state).state.seats[0]?.deck ?? [];
    const inDiscard = (state: typeof tab.state) => deck.filter((id) => state.cards[id]?.zone === "discard").length;
    let run = sendUnledgered(begin(tab.state), { type: "Trigger", cardId: soldier, effectId: "19085:action:1" }, tab.ctx);
    expect(inDiscard(run.state)).toBe(1);
    expect(triggers(run.state, tab)).toEqual(["17007:response:1"]);
    expect(run.state.cards[soldier]?.exhausted).toBe(true);
    run = sendUnledgered(run, { type: "Pass" }, tab.ctx);
    expect(inDiscard(run.state)).toBe(2);
    expect(run.state.cards[soldier]?.exhausted).toBe(true);
    run = sendUnledgered(run, { type: "Trigger", cardId: idsOf(tab, PIPE), effectId: "17007:response:1" }, tab.ctx);
    expect(run.state.seats[0]?.deck.at(-1)).toBe(deck[1]);
    expect(run.state.cards[deck[2] ?? ""]?.zone).toBe("discard");
    expect(run.state.cards[deck[3] ?? ""]?.zone).toBe("deck");
    expect(run.state.cards[soldier]?.exhausted).toBe(false);
    expect(run.state.deckDiscard).toBeUndefined();
  });

  // A cost paid as a card is played pushes no frame (Erebor Guard, 16004:A:2, "discard the top 2 cards of your deck to reduce its
  // cost by 2"): the second card is still discarded after the first card's window.
  it("17007:A:2 Dwarf Pipe: offered after each card Erebor Guard's cost discards", () => {
    const tab = table(EFFECTS, { heroes: [{ code: DWARF_HERO, seat: 0 }, { code: KAHLIEL, seat: 0 }], attached: [{ code: PIPE, host: DWARF_HERO }], hand: [{ code: GUARD, seat: 0 }], playerDeck: [{ code: "card", seat: 0 }, { code: ALLY, seat: 0 }, { code: ALLY, seat: 0 }] }, 2);
    const [first, second, third] = begin(tab.state).state.seats[0]?.deck ?? [];
    const zones = (state: typeof tab.state) => [first, second, third].map((id) => state.cards[id ?? ""]?.zone);
    let run = sendUnledgered(begin(tab.state), { type: "PlayCard", cardId: idsOf(tab, GUARD), payments: [{ heroId: idsOf(tab, DWARF_HERO), amount: 2 }] }, tab.ctx);
    expect(zones(run.state)).toEqual(["discard", "deck", "deck"]);
    expect(triggers(run.state, tab)).toEqual(["17007:response:1"]);
    run = sendUnledgered(run, { type: "Pass" }, tab.ctx);
    expect(zones(run.state)).toEqual(["discard", "discard", "deck"]);
    expect(triggers(run.state, tab)).toEqual(["17007:response:1"]);
    run = sendUnledgered(run, { type: "Pass" }, tab.ctx);
    expect(run.state.cards[idsOf(tab, GUARD)]?.zone).toBe("play");
    expect(run.state.deckDiscard).toBeUndefined();
  });

  // An encounter card's discard from a player's deck goes at once (docs/scenarios/haradrim/the-mumakil.md, Readings): both cards
  // are in the discard pile before either is announced.
  it("17007:A:2 Dwarf Pipe: an encounter card's discard of several cards goes at once", () => {
    const tab = table(EFFECTS, { heroes: [{ code: DWARF_HERO, seat: 0 }, { code: KAHLIEL, seat: 0 }], attached: [{ code: PIPE, host: DWARF_HERO }], staging: [MILL], playerDeck: [{ code: "card", seat: 0 }, { code: ALLY, seat: 0 }, { code: ALLY, seat: 0 }] });
    const [first, second] = begin(tab.state).state.seats[0]?.deck ?? [];
    const state = discardFromDeck(tab.state, { verb: "DiscardFromDeck", amount: 2 }, { seat: 0, sourceId: idsOf(tab, MILL) }, tab.ctx);
    expect([state.cards[first ?? ""]?.zone, state.cards[second ?? ""]?.zone]).toEqual(["discard", "discard"]);
    expect(state.deckDiscard).toBeUndefined();
    expect(state.pendingEvents?.map((event) => event.cardId)).toEqual([first, second]);
  });

  // An exhausted Pipe cannot pay its cost: the Response is not offered.
  it("17007:A:2 Dwarf Pipe: not offered while the Pipe is exhausted", () => {
    const tab = table(EFFECTS, { heroes: [{ code: DWARF_HERO, seat: 0 }, { code: KAHLIEL, seat: 0 }], attached: [{ code: PIPE, host: DWARF_HERO }], hand: [{ code: INITIATIVE, seat: 0 }], playerDeck: [{ code: "card", seat: 0 }, { code: ALLY, seat: 0 }] });
    const state = updateCard(tab.state, idsOf(tab, PIPE), { exhausted: true });
    const run = play(begin(state), tab, idsOf(tab, INITIATIVE));
    expect(triggers(run.state, tab)).not.toContain("17007:response:1");
  });
});

describe("Kahliel's Headdress (17010:A:1, A:2, A:3)", () => {
  // "Attach to Kahliel. Restricted.": Kahliel is offered; another Harad hero and a Harad ally are not.
  lineSpec("17010:A:1", "Kahliel's Headdress: Attach to Kahliel", (effects) => {
    const tab = table(effects, { heroes: [{ code: KAHLIEL, seat: 0 }, { code: HARAD_HERO, seat: 0 }], allies: [{ code: HARAD, seat: 0 }], hand: [{ code: HEADDRESS, seat: 0 }] });
    const headdress = idsOf(tab, HEADDRESS);
    expect(hosts(tab, headdress)).toEqual([idsOf(tab, KAHLIEL)]);
    expect(play(begin(tab.state), tab, headdress, idsOf(tab, KAHLIEL)).state.cards[headdress]?.host).toBe(idsOf(tab, KAHLIEL));
  });

  // "Each Harad character gets +1 Willpower.": played on Kahliel, it gives +1 to Kahliel, the Harad ally and the other player's Harad
  // hero, and nothing to the Pal (not Harad).
  lineSpec("17010:A:2", "Kahliel's Headdress: each Harad character gets +1 Willpower", (effects) => {
    const tab = table(effects, { seats: 2, heroes: [{ code: KAHLIEL, seat: 0 }, { code: PAL, seat: 0 }, { code: HARAD_HERO, seat: 1 }], allies: [{ code: HARAD, seat: 0 }], hand: [{ code: HEADDRESS, seat: 0 }] });
    const [kahliel, pal, other, ally] = [idsOf(tab, KAHLIEL), idsOf(tab, PAL), idsOf(tab, HARAD_HERO), idsOf(tab, HARAD)];
    const run = play(begin(tab.state), tab, idsOf(tab, HEADDRESS), kahliel);
    expect(stat(run.state, tab, kahliel, "willpower")).toBe(2 + 1);
    expect(stat(run.state, tab, ally, "willpower")).toBe(1 + 1);
    expect(stat(run.state, tab, other, "willpower")).toBe(1 + 1);
    expect(stat(run.state, tab, pal, "willpower")).toBe(1);
  });

  // The Headdress on Kahliel, a deck of three different cards, and the discard pile given (the last row on top).
  function refreshed(effects: readonly Effect[], pile: readonly string[]): { tab: Table; ids: string[]; deck: readonly string[] } {
    const scene = table(effects, { heroes: [{ code: KAHLIEL, seat: 0 }], attached: [{ code: HEADDRESS, host: KAHLIEL }], playerDeck: [{ code: "card", seat: 0 }, { code: PAL, seat: 0 }, { code: "plain", seat: 0 }] });
    const { tab, ids } = discarded(scene, pile.map((code) => [code, 0] as const));
    return { tab, ids, deck: tab.state.seats[0]?.deck ?? [] };
  }

  // "Refresh Action: Exhaust Kahliel's Headdress to shuffle the topmost Harad ally in your discard pile into your deck.": a plain ally,
  // a Harad ally and a second Harad ally on top. In the planning phase it is not offered; in the refresh phase the Headdress is
  // exhausted, the top Harad ally goes into the deck and the deck is shuffled; the Harad ally under it stays in the discard pile.
  lineSpec("17010:A:3", "Kahliel's Headdress: exhaust it in the refresh phase to shuffle the topmost Harad ally into the deck", (effects) => {
    const { tab, ids: [plain = "", lower = "", topmost = ""], deck } = refreshed(effects, [ALLY, HARAD, SCOUT]);
    const headdress = idsOf(tab, HEADDRESS);
    expect(triggers(tab.state, tab)).not.toContain("17010:action:1");
    let run = enter(tab.state, tab, "refresh");
    expect(triggers(run.state, tab)).toContain("17010:action:1");
    run = sendUnledgered(run, { type: "Trigger", cardId: headdress, effectId: "17010:action:1" }, tab.ctx);
    expect(run.state.window?.kind).not.toBe("choose");
    expect(run.state.cards[headdress]?.exhausted).toBe(true);
    expect(run.state.cards[topmost]?.zone).toBe("deck");
    expect(run.state.cards[lower]?.zone).toBe("discard");
    expect(run.state.cards[plain]?.zone).toBe("discard");
    const after = run.state.seats[0]?.deck ?? [];
    expect([...after].sort()).toEqual([...deck, topmost].sort());
    // Shuffled: the cards that were in the deck are not in their old order with the ally on the top or the bottom.
    expect([[topmost, ...deck], [...deck, topmost]]).not.toContainEqual(after);
  });

  lineSpec("17010:A:3", "Kahliel's Headdress: the topmost Harad ally under a plain ally is shuffled in", (effects) => {
    const { tab, ids: [lower = "", topmost = ""] } = refreshed(effects, [HARAD, SCOUT, ALLY]);
    let run = enter(tab.state, tab, "refresh");
    expect(triggers(run.state, tab)).toContain("17010:action:1");
    run = sendUnledgered(run, { type: "Trigger", cardId: idsOf(tab, HEADDRESS), effectId: "17010:action:1" }, tab.ctx);
    expect(run.state.cards[topmost]?.zone).toBe("deck");
    expect(run.state.cards[lower]?.zone).toBe("discard");
  });

  // With no Harad ally in the discard pile there is nothing to shuffle in: not offered.
  it("17010:A:3 Kahliel's Headdress: not offered without a Harad ally in the discard pile", () => {
    const scene = table(EFFECTS, { heroes: [{ code: KAHLIEL, seat: 0 }], attached: [{ code: HEADDRESS, host: KAHLIEL }] });
    const { tab } = discarded(scene, [[ALLY, 0]]);
    expect(triggers(enter(tab.state, tab, "refresh").state, tab)).not.toContain("17010:action:1");
  });
});
