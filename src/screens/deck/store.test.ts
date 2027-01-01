import Database from "better-sqlite3";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { describe, expect, it } from "vitest";

import migrations from "../../../drizzle/migrations";
import { deleteDeck, duplicateDeck, isStarterDeck, listDecks, newDeckId, readDeck, resetStarterDeck, setDeckFavourite, writeDeck, writeDeckOrder } from "./store.ts";
import { insertStarterDecks, starterDeck, STEALTH_ID, WISDOM_ID } from "./starter-decks.ts";

function openUser() {
  const sqlite = new Database(":memory:");
  for (const entry of migrations.journal.entries) {
    const key = `m${entry.idx.toString().padStart(4, "0")}` as keyof typeof migrations.migrations;
    for (const statement of migrations.migrations[key].split("--> statement-breakpoint")) if (statement.trim()) sqlite.exec(statement.trim());
  }
  return drizzle(sqlite);
}

// The two starters alone: a first launch also adds the four Starter Decks (starter-seed.test.ts), which these orders leave out.
function withStarters(user: ReturnType<typeof openUser>): void {
  insertStarterDecks(user);
  for (const deck of listDecks(user)) if (!isStarterDeck(deck.id)) deleteDeck(user, deck.id);
}

describe("deck store", () => {
  it("saves a deck that is not ready to play, and rewrites it under the same id", () => {
    const user = openUser();
    const id = writeDeck(user, { id: null, name: "  Hobbits ", heroes: ["141002"], cards: [{ code: "01073", count: 1 }], side: [{ code: "01080", count: 2 }] }, 1000);
    expect(readDeck(user, id)).toEqual({ id, name: "Hobbits", heroes: ["141002"], cards: [{ code: "01073", count: 1 }], side: [{ code: "01080", count: 2 }], updatedAt: 1000, favourite: false });
    expect(writeDeck(user, { id, name: "Halflings", heroes: [], cards: [] }, 2000)).toBe(id);
    // A write with no side deck clears it.
    expect(readDeck(user, id)).toMatchObject({ name: "Halflings", heroes: [], cards: [], side: [], updatedAt: 2000 });
    expect(listDecks(user)).toHaveLength(1);
  });

  it("lists the deck saved last first, and the starters after", () => {
    const user = openUser();
    withStarters(user);
    const older = writeDeck(user, { id: null, name: "Older", heroes: [], cards: [] }, 1000);
    const newer = writeDeck(user, { id: null, name: "Newer", heroes: [], cards: [] }, 2000);
    expect(listDecks(user).map((deck) => deck.id)).toEqual([newer, older, STEALTH_ID, WISDOM_ID]);
  });

  it("duplicates a deck under a new id and name", () => {
    const user = openUser();
    withStarters(user);
    const copy = duplicateDeck(user, STEALTH_ID, "Stealth and Steadfastness copy", 3000);
    const printed = starterDeck(STEALTH_ID);
    expect(copy).toMatchObject({ name: "Stealth and Steadfastness copy", heroes: printed.heroes, cards: printed.cards, updatedAt: 3000 });
    expect(copy?.id).not.toBe(STEALTH_ID);
    expect(isStarterDeck(copy?.id ?? "")).toBe(false);
    expect(duplicateDeck(user, "missing", "x")).toBeNull();
  });

  it("deletes a deck of the player's own, and resets a starter instead of deleting it", () => {
    const user = openUser();
    withStarters(user);
    const id = writeDeck(user, { id: null, name: "Mine", heroes: [], cards: [] });
    deleteDeck(user, id);
    expect(readDeck(user, id)).toBeNull();
    expect(() => deleteDeck(user, STEALTH_ID)).toThrow("Reset it instead");
    writeDeck(user, { id: STEALTH_ID, name: "Changed", heroes: [], cards: [] }, 5000);
    resetStarterDeck(user, STEALTH_ID);
    const printed = starterDeck(STEALTH_ID);
    expect(readDeck(user, STEALTH_ID)).toEqual({ ...printed, side: [], favourite: false, updatedAt: null });
  });
});

describe("newDeckId", () => {
  it("is the time and an eight-character random tail, without crypto", () => {
    expect(newDeckId(0, () => 0)).toBe("deck-0-00000000");
    expect(newDeckId(36, () => 0.5)).toBe("deck-10-i0000000");
  });

  it("differs between two decks saved in the same millisecond", () => {
    expect(newDeckId(1000)).not.toBe(newDeckId(1000));
  });
});

describe("deck order", () => {
  it("keeps a dragged order, with a deck that has no position ahead of it", () => {
    const user = openUser();
    withStarters(user);
    const first = writeDeck(user, { id: null, name: "First", heroes: [], cards: [] }, 1000);
    const second = writeDeck(user, { id: null, name: "Second", heroes: [], cards: [] }, 2000);
    expect(listDecks(user).map((deck) => deck.id)).toEqual([second, first, STEALTH_ID, WISDOM_ID]);

    writeDeckOrder(user, [STEALTH_ID, first, WISDOM_ID, second]);
    expect(listDecks(user).map((deck) => deck.id)).toEqual([STEALTH_ID, first, WISDOM_ID, second]);

    // A new deck has no position and leads; saving an ordered deck keeps its place.
    const fresh = writeDeck(user, { id: null, name: "Fresh", heroes: [], cards: [] }, 3000);
    writeDeck(user, { id: second, name: "Second, edited", heroes: [], cards: [] }, 4000);
    expect(listDecks(user).map((deck) => deck.id)).toEqual([fresh, STEALTH_ID, first, WISDOM_ID, second]);
  });

  it("orders several decks with no position as it always did", () => {
    const user = openUser();
    withStarters(user);
    const older = writeDeck(user, { id: null, name: "Older", heroes: [], cards: [] }, 1000);
    writeDeckOrder(user, [STEALTH_ID, WISDOM_ID, older]);
    const a = writeDeck(user, { id: null, name: "A", heroes: [], cards: [] }, 5000);
    const b = writeDeck(user, { id: null, name: "B", heroes: [], cards: [] }, 6000);
    expect(listDecks(user).map((deck) => deck.id)).toEqual([b, a, STEALTH_ID, WISDOM_ID, older]);
  });

  it("ignores ids that are not decks and survives a reset or a delete", () => {
    const user = openUser();
    withStarters(user);
    const mine = writeDeck(user, { id: null, name: "Mine", heroes: [], cards: [] }, 1000);
    writeDeckOrder(user, [mine, "gone", WISDOM_ID, STEALTH_ID]);
    resetStarterDeck(user, WISDOM_ID);
    expect(listDecks(user).map((deck) => deck.id)).toEqual([mine, WISDOM_ID, STEALTH_ID]);
    deleteDeck(user, mine);
    expect(listDecks(user).map((deck) => deck.id)).toEqual([WISDOM_ID, STEALTH_ID]);
  });

  it("leaves out a row that does not read as a deck, and reads the others", () => {
    const user = openUser();
    const good = writeDeck(user, { id: null, name: "Good", heroes: ["01001"], cards: [{ code: "01073", count: 2 }] }, 1000);
    for (const [id, heroes, cards] of [["bad-json", "not json", "[]"], ["bad-shape", "{}", "[]"], ["bad-card", "[]", '[{"code":1,"count":"x"}]']]) {
      user.run(sql`INSERT INTO decks (id, name, heroes, cards) VALUES (${id}, 'Bad', ${heroes}, ${cards})`);
    }
    expect(listDecks(user).map((deck) => deck.id)).toEqual([good]);
    expect(readDeck(user, "bad-json")).toBeNull();
    expect(readDeck(user, "bad-shape")).toBeNull();
    expect(readDeck(user, good)).toMatchObject({ heroes: ["01001"], cards: [{ code: "01073", count: 2 }], side: [] });
  });
});

describe("favourite decks", () => {
  it("lists the favourites first, each group in the player's order, and an unstarred deck goes back to its place", () => {
    const user = openUser();
    withStarters(user);
    const first = writeDeck(user, { id: null, name: "First", heroes: [], cards: [] }, 1000);
    const second = writeDeck(user, { id: null, name: "Second", heroes: [], cards: [] }, 2000);
    writeDeckOrder(user, [first, second, STEALTH_ID, WISDOM_ID]);

    setDeckFavourite(user, WISDOM_ID, true);
    setDeckFavourite(user, second, true);
    expect(listDecks(user).map((deck) => [deck.id, deck.favourite])).toEqual([
      [second, true],
      [WISDOM_ID, true],
      [first, false],
      [STEALTH_ID, false],
    ]);

    setDeckFavourite(user, second, false);
    expect(listDecks(user).map((deck) => deck.id)).toEqual([WISDOM_ID, first, second, STEALTH_ID]);
  });

  it("puts an unstarred deck back in its place after the others were reordered", () => {
    const user = openUser();
    const [a, b, c, d] = ["A", "B", "C", "D"].map((name, at) => writeDeck(user, { id: null, name, heroes: [], cards: [] }, 1000 + at)) as [string, string, string, string];
    writeDeckOrder(user, [a, b, c, d]);
    setDeckFavourite(user, d, true);
    expect(listDecks(user).map((deck) => deck.id)).toEqual([d, a, b, c]);
    // The Decks tab writes only the group it reordered: B above A among the others.
    writeDeckOrder(user, [b, a, c]);
    expect(listDecks(user).map((deck) => deck.id)).toEqual([d, b, a, c]);
    setDeckFavourite(user, d, false);
    expect(listDecks(user).map((deck) => deck.id)).toEqual([b, a, c, d]);
  });

  it("keeps the star when the deck is saved or reset, and does not copy it to a duplicate", () => {
    const user = openUser();
    withStarters(user);
    const mine = writeDeck(user, { id: null, name: "Mine", heroes: [], cards: [] }, 1000);
    setDeckFavourite(user, mine, true);
    setDeckFavourite(user, STEALTH_ID, true);
    writeDeck(user, { id: mine, name: "Mine, edited", heroes: [], cards: [] }, 2000);
    resetStarterDeck(user, STEALTH_ID);
    expect(readDeck(user, mine)?.favourite).toBe(true);
    expect(readDeck(user, STEALTH_ID)?.favourite).toBe(true);
    expect(duplicateDeck(user, mine, "Copy", 3000)?.favourite).toBe(false);
  });
});
