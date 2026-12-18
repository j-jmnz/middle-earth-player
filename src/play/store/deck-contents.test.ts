// The deck lists (docs/brief.md, Deck lists): every card of a deck in the game, the copies of one card as one row, and nothing of where a card is now or of the order of the deck.
// Built with the scene kit, no game is played.
import { describe, expect, it } from "vitest";

import { idOf, idsOf, tableFromLayout } from "../../../test/harness/scene-kit.ts";
import { moveCard } from "../../rules/core/zones.ts";
import { reanimateCard } from "../../rules/families/angmar/reanimate/reanimate.ts";
import { deckContents, deckContentsFromKey, deckContentsKey } from "./deck-contents.ts";

// Passage Through Mirkwood with two seats: encounter cards in the encounter deck, in staging and in the encounter discard pile, and player cards in each seat's deck and hand.
// 01096 Forest Spider, 01099 Old Forest Road, 01077 Great Forest Web, 01074 King Spider; 01026 Steward of Gondor, 01057 Unexpected Courage (attachments), 01050 A Test of Will (event).
function scene() {
  return tableFromLayout("passage-through-mirkwood", {
    seats: 2,
    deck: ["01096", "01096", "01099", "01077"],
    staging: ["01096"],
    discard: ["01074"],
    deckOf: [{ code: "01026", seat: 0 }, { code: "01057", seat: 0 }, { code: "01050", seat: 1 }],
    hand: [{ code: "01026", seat: 0 }, { code: "01050", seat: 1 }],
  }, { extra: ["01026", "01057", "01050"] });
}

const rowsOf = (made: ReturnType<typeof scene>, deck: "deck" | "encounterDeck", seat = 0) => deckContents(made.state, made.ctx, deck, seat).rows.map((row) => `${made.cards.get(row.code)?.name} x${row.count}`);

describe("the deck lists", () => {
  it("lists every encounter card of the game wherever it lies, the copies of one card as one row, and no quest card", () => {
    const made = scene();
    const list = deckContents(made.state, made.ctx, "encounterDeck", 0);
    expect(rowsOf(made, "encounterDeck")).toEqual(expect.arrayContaining(["Forest Spider x3", "Old Forest Road x1", "Great Forest Web x1", "King Spider x1"]));
    expect(list.rows.every((row) => made.cards.get(row.code)?.type !== "quest")).toBe(true);
    expect(list.total).toBe(list.rows.reduce((sum, row) => sum + row.count, 0));
  });

  it("lists each seat's own cards, from its deck and hand alike, by type then name, and no hero", () => {
    const made = scene();
    expect(rowsOf(made, "deck", 0)).toEqual(["Steward of Gondor x2", "Unexpected Courage x1"]);
    expect(rowsOf(made, "deck", 1)).toEqual(["A Test of Will x2"]);
  });

  it("says the same while a card moves between hidden places: the deck, a hand, play, a shadow card, the discard pile", () => {
    const made = scene();
    const encounter = deckContentsKey(made.state, made.ctx, "encounterDeck", 0);
    const player = deckContentsKey(made.state, made.ctx, "deck", 0);
    const [spider] = idsOf(made.state, "01096");
    const stewards = idsOf(made.state, "01026");
    let moved = moveCard(made.state, spider ?? "", { zone: "encounterDiscard" });
    moved = moveCard(moved, idOf(moved, "01077"), { zone: "staging" });
    moved = moveCard(moved, stewards[0] ?? "", { zone: "play", seat: 0 });
    moved = moveCard(moved, stewards[1] ?? "", { zone: "discard", seat: 0 });
    moved = moveCard(moved, idOf(moved, "01057"), { zone: "hand", seat: 0 });
    moved = moveCard(moved, idOf(moved, "01074"), { zone: "encounterDeck" });
    expect(deckContentsKey(moved, made.ctx, "encounterDeck", 0)).toBe(encounter);
    expect(deckContentsKey(moved, made.ctx, "deck", 0)).toBe(player);
  });

  it("keeps a card turned facedown into a Reanimated Dead on its seat's row, so the list never says which card lies facedown (mec108.reanimated-dead)", () => {
    const made = scene();
    const before = deckContentsKey(made.state, made.ctx, "deck", 0);
    const top = made.state.seats[0].deck[0] ?? "";
    const dead = reanimateCard(made.state, top, 0, "engaged", []);
    expect(dead.cards[top]?.code).toMatch(/~dead$/);
    expect(deckContentsKey(dead, made.ctx, "deck", 0)).toBe(before);
    expect(deckContentsKey(dead, made.ctx, "encounterDeck", 0)).toBe(deckContentsKey(made.state, made.ctx, "encounterDeck", 0));
  });

  it("does not follow the order of the deck", () => {
    const made = scene();
    const [first, second] = made.state.seats;
    const shuffled = { ...made.state, encounterDeck: [...made.state.encounterDeck].reverse(), seats: [{ ...first, deck: [...first.deck].reverse() }, { ...second, deck: [...second.deck].reverse() }] as const };
    expect(deckContentsKey(shuffled, made.ctx, "encounterDeck", 0)).toBe(deckContentsKey(made.state, made.ctx, "encounterDeck", 0));
    expect(deckContentsKey(shuffled, made.ctx, "deck", 0)).toBe(deckContentsKey(made.state, made.ctx, "deck", 0));
  });

  it("returns its earlier result for the same game, and reads back from its key", () => {
    const made = scene();
    const list = deckContents(made.state, made.ctx, "encounterDeck", 0);
    expect(deckContents(made.state, made.ctx, "encounterDeck", 0)).toBe(list);
    expect(deckContentsFromKey(deckContentsKey(made.state, made.ctx, "encounterDeck", 0))).toEqual(list);
    expect(deckContentsFromKey(deckContentsKey(made.state, made.ctx, "deck", 1))).toEqual(deckContents(made.state, made.ctx, "deck", 1));
  });
});
