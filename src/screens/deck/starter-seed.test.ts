import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/expo-sqlite/migrator";
import { describe, expect, it, vi } from "vitest";

import migrations from "../../../drizzle/migrations";
import { drizzleOf, openMemory } from "../../../test/harness/sqlite-async";
import { prebuiltDecks } from "./import.ts";
import { completeStarterInsert, insertStarterDecks, STEALTH_ID, starterSeedReason, starterSeedStatus, WISDOM_ID } from "./starter-decks.ts";
import { deleteDeck, listDecks, readDeck, writeDeck } from "./store.ts";

const STARTER_DECKS = ["dwarves-of-durin", "elves-of-lorien", "defenders-of-gondor", "riders-of-rohan"];

describe("starter seed", () => {
  it("does not mark the starters ready when the insert throws", () => {
    expect(starterSeedStatus()).toBe("pending");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    completeStarterInsert(() => {
      throw new Error("insert failed");
    });
    expect(starterSeedStatus()).toBe("missing");
    expect(starterSeedReason()).toBe("insert failed");
    completeStarterInsert(() => undefined);
    expect(starterSeedStatus()).toBe("ready");
    expect(starterSeedReason()).toBeNull();
    warn.mockRestore();
  });
});

// docs/brief.md, Deckbuilding: what a launch puts in the deck list (issue #794).
describe("insertStarterDecks", () => {
  async function open() {
    const db = drizzleOf(openMemory());
    await migrate(db as never, migrations as never);
    return db as never as Parameters<typeof insertStarterDecks>[0];
  }
  const ids = (db: Awaited<ReturnType<typeof open>>) => listDecks(db).map((deck) => deck.id);

  it("gives a new player the two starters, then the four Starter Decks as the import screen has them", async () => {
    const db = await open();
    insertStarterDecks(db);
    expect(ids(db)).toEqual([STEALTH_ID, WISDOM_ID, ...STARTER_DECKS]);
    for (const id of ids(db)) {
      const printed = prebuiltDecks().find((deck) => deck.id === id);
      expect(readDeck(db, id), id).toMatchObject({ name: printed?.name, heroes: printed?.heroes, cards: printed?.cards, side: printed?.sideboard, updatedAt: null });
    }
  });

  it("does not bring back a Starter Deck the player deleted", async () => {
    const db = await open();
    insertStarterDecks(db);
    for (const id of STARTER_DECKS) deleteDeck(db, id);
    insertStarterDecks(db);
    expect(ids(db)).toEqual([STEALTH_ID, WISDOM_ID]);
  });

  it("adds nothing when one insert fails, so the next launch still gives all six", async () => {
    const db = await open();
    db.run(sql`create trigger fail before insert on decks when new.id = 'riders-of-rohan' begin select raise(abort, 'no room'); end`);
    expect(() => insertStarterDecks(db)).toThrow();
    expect(ids(db)).toEqual([]);
    db.run(sql`drop trigger fail`);
    insertStarterDecks(db);
    expect(ids(db)).toHaveLength(6);
  });

  it("gives a player who already has decks only a missing starter", async () => {
    const db = await open();
    const own = writeDeck(db, { id: null, name: "Mine", heroes: [], cards: [] });
    insertStarterDecks(db);
    expect(ids(db)).toEqual([own, STEALTH_ID, WISDOM_ID]);
  });
});
