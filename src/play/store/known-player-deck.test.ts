import { beforeAll, describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import { moveCard } from "../../rules/core/zones.ts";
import { legalIntents, type PlayerIntent } from "../../rules/engine/reduce.ts";
import { shuffleSeatDeck } from "../../rules/families/deck/moves.ts";
import { payFor, starterBase } from "../../../test/scenarios/a-shadow-of-the-past/starter-scene.ts";
import { loadPrinted } from "../../../test/harness/catalog.ts";
import { playerTableFor } from "../../../test/harness/player-table.ts";
import { idsOf, type Scene, type Table } from "../../../test/harness/scene.ts";
import { deckOpens, knownCards, nextSeen, NONE_SEEN, type SeenCards } from "./seen-top.ts";
import { NO_ROUNDS } from "./log/rounds.ts";
import { createTableStore, type TableStore } from "./store.ts";

// Rules: rr.search; ledger lines 02079:A:1 (Gildor Inglorion), 04106:A:1 (Imladris Stargazer), 142003:A:2 (Galadriel), 142009:A:2 (Wizard Pipe) and 142002:A:1 (Gandalf) (docs/design-system-table.md, Piles)
const GILDOR = "02079";
const STARGAZER = "04106";
const GALADRIEL = "142003";
const PIPE = "142009";
const ISTAR = "01073";
const DECK = ["01026", "01057", "01050", "01034", "01046", "01062"];
const HEED = "12009";
const SEARCH = "01067";
const HELD = "01070";
const PAL = "pal";
let base: Awaited<ReturnType<typeof starterBase>>;
const table = playerTableFor(() => base);

beforeAll(async () => {
  const starter = await starterBase();
  base = { ...starter, cards: new Map([...starter.cards, ...(await loadPrinted([GILDOR, STARGAZER, GALADRIEL, PIPE, ISTAR, HEED, SEARCH, "01001", "01012", HELD, ...DECK]))]) };
});

const scene = (more: Scene): Table => table(EFFECTS, { start: "planning", heroes: [{ code: PAL, seat: 0 }], playerDeck: DECK.map((code) => ({ code, seat: 0 })), ...more });
const opened = (tab: Table): TableStore => createTableStore({ ctx: tab.ctx, game: tab.state });
const sendTo = (store: TableStore, intent: PlayerIntent) => expect(store.getState().dispatch(intent), store.getState().refusal ?? "").toBe(true);
const choose = (store: TableStore, optionId: string) => sendTo(store, { type: "Choose", optionId });
const known = (store: TableStore, seat = 0) => knownCards(store.getState(), "deck", seat);
const deckOf = (store: TableStore, seat = 0) => store.getState().game.seats[seat]?.deck ?? [];
const as = (game: ScenarioState, seen: SeenCards, mySeat: number | null) => knownCards({ game, seen, mySeat, spectating: false, faceUpDecks: [] }, "deck", 0);
// Puts the cards looked at back in the order the table offers them, until no choice is open.
const arrange = (store: TableStore) => {
  for (let window = store.getState().game.window; window?.kind === "choose"; window = store.getState().game.window) choose(store, window.options[0] ?? "");
};

describe("the known cards on top of a player deck", () => {
  it("02079:A:1 Gildor: holds the three cards put back, the one from the hand on top of them, until each is drawn", () => {
    const tab = scene({ allies: [{ code: GILDOR, seat: 0 }], hand: [{ code: HELD, seat: 0 }] });
    const store = opened(tab);
    const [first = "", second = "", third = "", fourth = ""] = deckOf(store);
    const held = idsOf(tab, HELD);
    expect(deckOpens(store.getState(), "deck", 0)).toBe("list");
    sendTo(store, { type: "Trigger", cardId: idsOf(tab, GILDOR), effectId: "02079:action:1" });
    expect(known(store)).toEqual([first, second, third]);
    sendTo(store, { type: "Pass" });
    choose(store, second);
    // The one card of the hand is switched in with no choice; then the order.
    choose(store, held);
    choose(store, third);
    expect(deckOf(store).slice(0, 4)).toEqual([held, third, first, fourth]);
    expect(known(store)).toEqual([held, third, first]);
    expect(deckOpens(store.getState(), "deck", 0)).toBe("top");
    // Drawn one at a time, the next known card is on top; then the deck is unknown again.
    let { game, seen } = store.getState();
    for (const left of [[third, first], [first], []]) {
      const drawn = moveCard(game, game.seats[0]?.deck[0] ?? "", { zone: "hand", seat: 0 });
      seen = nextSeen(seen, game, drawn);
      game = drawn;
      expect(as(game, seen, null)).toEqual(left);
    }
  });

  it("is forgotten when the deck is shuffled, and an Undo of a later move keeps what was known", () => {
    const tab = scene({ allies: [{ code: STARGAZER, seat: 0 }], hand: [{ code: "ally", seat: 0 }] });
    const store = opened(tab);
    sendTo(store, { type: "Trigger", cardId: idsOf(tab, STARGAZER), effectId: "04106:action:1" });
    sendTo(store, { type: "Pass" });
    arrange(store);
    const { game, seen } = store.getState();
    const top = game.seats[0]?.deck.slice(0, 5);
    expect(nextSeen(seen, game, shuffleSeatDeck(game, 0)).size).toBe(0);
    // Playing an ally from the hand shows nothing hidden, so it can be taken back.
    sendTo(store, { type: "PlayCard", cardId: idsOf(tab, "ally"), payments: [{ heroId: idsOf(tab, PAL), amount: tab.ctx.cards.get("ally")?.cost ?? 0 }] });
    expect(known(store)).toEqual(top);
    expect(store.getState().undo()).toBe(true);
    expect(known(store)).toEqual(top);
  });

  it("04106:A:1 Imladris Stargazer: is known to the player who looked, not to the one who chose them, at an online table", () => {
    const tab = scene({ seats: 2, heroes: [{ code: PAL, seat: 0 }, { code: PAL, seat: 1 }], allies: [{ code: STARGAZER, seat: 0 }], playerDeck: DECK.map((code) => ({ code, seat: 1 })) });
    const store = opened(tab);
    sendTo(store, { type: "Trigger", cardId: idsOf(tab, STARGAZER), effectId: "04106:action:1" });
    // Player 1's Stargazer; the only player with cards in their deck is player 2, who looks.
    const { game, seen } = store.getState();
    expect(game.window).toMatchObject({ kind: "look", seat: 1 });
    const seenBy = (mySeat: number | null, spectating = false) => knownCards({ game, seen, mySeat, spectating, faceUpDecks: [] }, "deck", 1);
    expect(seenBy(1)).toEqual(deckOf(store, 1).slice(0, 5));
    expect(seenBy(null)).toEqual(seenBy(1));
    expect(seenBy(0)).toEqual([]);
    expect(seenBy(1, true)).toEqual([]);
  });

  it("04106:A:1 Imladris Stargazer: holds all five cards in the order the player puts them back", () => {
    const tab = scene({ allies: [{ code: STARGAZER, seat: 0 }] });
    const store = opened(tab);
    sendTo(store, { type: "Trigger", cardId: idsOf(tab, STARGAZER), effectId: "04106:action:1" });
    sendTo(store, { type: "Pass" });
    const window = store.getState().game.window;
    const last = window?.kind === "choose" ? (window.options.at(-1) ?? "") : "";
    choose(store, last);
    arrange(store);
    expect(known(store)[0]).toBe(last);
    expect(known(store)).toEqual(deckOf(store).slice(0, 5));
  });

  it("142003:A:2 Galadriel: a search of the top 5 cards that opens no look leaves the cards put back known", () => {
    // Steward of Gondor and Unexpected Courage are the attachments of cost 3 or less in the top 5.
    const tab = scene({ hand: [{ code: GALADRIEL, seat: 0 }], resources: 6 });
    const store = opened(tab);
    const play = legalIntents(tab.state, tab.ctx).find((intent) => intent.type === "PlayCard");
    expect(play).toBeDefined();
    const top = deckOf(store).slice(0, 5);
    sendTo(store, { type: "PlayCard", cardId: idsOf(tab, GALADRIEL), payments: [{ heroId: idsOf(tab, PAL), amount: tab.ctx.cards.get(GALADRIEL)?.cost ?? 0 }] });
    if (store.getState().game.window?.kind === "response") sendTo(store, { type: "Trigger", cardId: idsOf(tab, GALADRIEL), effectId: "142003:response:1" });
    const [taken = ""] = top;
    choose(store, taken);
    arrange(store);
    expect(store.getState().game.cards[taken]?.zone).toBe("play");
    expect([...known(store)].sort()).toEqual(top.slice(1).sort());
    expect(known(store)).toEqual(deckOf(store).slice(0, 4));
  });

  // Player 1 plays an event from the hand.
  const pays = (tab: Table, code: string, amount: number) => ({ type: "PlayCard", cardId: idsOf(tab, code), payments: [{ heroId: tab.state.seats[0]?.heroes[0] ?? "", amount }] }) as const;
  const options = (store: TableStore) => {
    const window = store.getState().game.window;
    return window?.kind === "choose" ? window.options : [];
  };

  it("12009:A:1 Heed the Dream: a search shows its cards while it is open, and nothing is known after its shuffle", () => {
    const tab = scene({ seats: 2, heroes: [{ code: "01001", seat: 0 }, { code: "01012", seat: 0 }, { code: PAL, seat: 1 }], hand: [{ code: HEED, seat: 0 }], playerDeck: DECK.map((code) => ({ code, seat: 1 })) });
    const store = opened(tab);
    const of = (mySeat: number) => knownCards({ ...store.getState(), mySeat, spectating: false }, "deck", 1);
    sendTo(store, { type: "PlayCard", cardId: idsOf(tab, HEED), payments: payFor(tab.state, tab.ctx, idsOf(tab, HEED)) });
    if (options(store).includes("seat:1")) choose(store, "seat:1");
    expect(options(store)).toEqual(expect.arrayContaining([deckOf(store, 1)[0]]));
    expect(of(1)).toEqual(deckOf(store, 1).slice(0, 5));
    expect(of(0)).toEqual([]);
    const cursor = store.getState().game.seedCursor;
    choose(store, options(store)[0] ?? "");
    expect(store.getState().game.seedCursor).toBeGreaterThan(cursor);
    // The effect waits for the players to spend resources or not, and still holds the list of the cards it showed.
    expect(store.getState().game.window?.kind).toBe("choose");
    expect(store.getState().seen.size).toBe(0);
    choose(store, options(store).at(-1) ?? "");
    expect([...of(0), ...of(1)]).toEqual([]);
  });

  it("01067:A:1 Gandalf's Search: only the player who put the cards back knows their order", () => {
    const tab = scene({ seats: 2, heroes: [{ code: "01012", seat: 0 }, { code: PAL, seat: 1 }], hand: [{ code: SEARCH, seat: 0 }], playerDeck: DECK.map((code) => ({ code, seat: 1 })) });
    const ids = tab.state.seats[1]?.deck ?? [];
    const store = createTableStore({ ctx: tab.ctx, game: tab.state, history: [], ...NO_ROUNDS, seen: new Map(ids.slice(0, 5).map((id) => [id, [1]])) });
    const of = (mySeat: number) => knownCards({ ...store.getState(), mySeat, spectating: false }, "deck", 1);
    expect(of(1)).toEqual(ids.slice(0, 5));
    sendTo(store, { ...pays(tab, SEARCH, 3) });
    for (let n = 0; n < 9 && store.getState().game.window?.kind !== "look"; n += 1) choose(store, options(store).at(-1) ?? "");
    sendTo(store, { type: "Pass" });
    choose(store, ids[2] ?? "");
    choose(store, ids[1] ?? "");
    expect(deckOf(store, 1).slice(0, 4)).toEqual([ids[1], ids[0], ids[3], ids[4]]);
    expect(of(0)).toEqual([ids[1], ids[0]]);
    expect(of(1)).toEqual([]);
  });

  it("is learned by an online table from the room's states, and forgotten when the player opens the table again", () => {
    const tab = scene({ allies: [{ code: STARGAZER, seat: 0 }] });
    const online = { seat: 0, names: ["Frodo"], send: () => null, resign: () => null, undo: () => null, peekReturn: () => false };
    const room = opened(tab);
    const mine = createTableStore({ ctx: tab.ctx, game: tab.state, online });
    const now = { moves: [], names: ["Frodo"], undoable: null };
    sendTo(room, { type: "Trigger", cardId: idsOf(tab, STARGAZER), effectId: "04106:action:1" });
    mine.getState().adopt(room.getState().game, now);
    sendTo(room, { type: "Pass" });
    mine.getState().adopt(room.getState().game, now);
    expect(known(mine)).toEqual(deckOf(room).slice(0, 5));
    arrange(room);
    expect(known(createTableStore({ ctx: tab.ctx, game: room.getState().game, online }))).toEqual([]);
  });

  it("142009:A:2 Wizard Pipe: the card exchanged from the hand is known to its player alone, and the card under it is not", () => {
    const tab = scene({ allies: [{ code: ISTAR, seat: 0 }], hand: [{ code: HELD, seat: 0 }], attached: [{ code: PIPE, host: ISTAR }] });
    const store = opened(tab);
    sendTo(store, { type: "Trigger", cardId: idsOf(tab, PIPE), effectId: "142009:action:1" });
    if (store.getState().game.window?.kind === "choose") choose(store, idsOf(tab, HELD));
    const { game, seen } = store.getState();
    expect(known(store)).toEqual([idsOf(tab, HELD)]);
    expect(as(game, seen, 1)).toEqual([]);
  });

  it("knows a card that goes onto a deck from a discard pile, for every player", () => {
    const { state } = scene({ deck: ["f0"], discard: ["f0"] });
    const [back = ""] = state.encounterDiscard;
    const moved = moveCard(state, back, { zone: "encounterDeck" });
    const after = { ...moved, encounterDeck: [back, ...moved.encounterDeck.filter((id) => id !== back)] };
    const seen = nextSeen(NONE_SEEN, state, after);
    expect(knownCards({ game: after, seen, mySeat: 1, spectating: false, faceUpDecks: [] }, "encounterDeck", 0)).toEqual([back]);
  });

  it("142002:A:1 Gandalf: a top card played faceup opens as that card, and opens the known cards when one is known under it", () => {
    const { state } = scene({});
    const ids = state.seats[0]?.deck ?? [];
    const at = (seen: SeenCards) => ({ game: state, seen, mySeat: null, spectating: false, faceUpDecks: [0] });
    expect(deckOpens(at(NONE_SEEN), "deck", 0)).toBe("card");
    const second = at(new Map([[ids[1] ?? "", [0]]]));
    expect(knownCards(second, "deck", 0)).toEqual(ids.slice(0, 2));
    expect(deckOpens(second, "deck", 0)).toBe("top");
  });
});
