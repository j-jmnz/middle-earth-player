// The progressions in user.db (progression-store.ts): no row is no progression, each change is written back, a row that does not read is written over, and the Collection a deck list names reads the computed pool.
import Database from "better-sqlite3";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";

import migrations from "../../../drizzle/migrations";
import { PATH } from "../../campaign/progression/test-kit";
import { parseProgressions } from "../../campaign/progression/row";
import { progressionCollection, progressionCollectionId } from "../../campaign/progression/pool";
import { collectionOf, parseCollections } from "../collection/collections";
import { collectionStore } from "../collection/store";
import { bindProgressions, progressionStore, PROGRESSION_KEY } from "./progression-store";
import { settings } from "./user-schema";

function openUser() {
  const sqlite = new Database(":memory:");
  for (const entry of migrations.journal.entries) {
    const key = `m${entry.idx.toString().padStart(4, "0")}` as keyof typeof migrations.migrations;
    for (const statement of migrations.migrations[key].split("--> statement-breakpoint")) if (statement.trim()) sqlite.exec(statement.trim());
  }
  return { sqlite, user: drizzle(sqlite) };
}

const stored = (user: ReturnType<typeof openUser>["user"]) => user.select({ value: settings.value }).from(settings).where(eq(settings.key, PROGRESSION_KEY)).get()?.value;

afterEach(() => {
  progressionStore.getState().hydrate([]);
  collectionStore.getState().hydrate(parseCollections(null));
  collectionStore.getState().setComputed([]);
});

describe("progressions in user.db", () => {
  it("has none with no row, and writes each change back", () => {
    const { user } = openUser();
    const warnings: string[] = [];
    const stop = bindProgressions(user, (message) => warnings.push(message));
    expect(progressionStore.getState().progressions).toEqual([]);
    expect(progressionStore.getState().loaded).toBe(true);
    progressionStore.getState().add({ id: "p1", path: PATH, sagas: true, deckList: "l1" });
    progressionStore.getState().add({ id: "p2", path: PATH, sagas: false, start: "b", deckList: "l2" });
    progressionStore.getState().rename("p1", "My run");
    progressionStore.getState().skip(PATH, "p1", "o", true);
    expect(parseProgressions(stored(user))).toEqual([
      { id: "p1", name: "My run", path: "test", sagas: true, cards: "pack", start: "a", skipped: ["o"], deckList: "l1" },
      { id: "p2", name: "Progression 2", path: "test", sagas: false, cards: "pack", start: "b", skipped: [], deckList: "l2" },
    ]);
    progressionStore.getState().remove("p1");
    expect(parseProgressions(stored(user)).map((item) => item.id)).toEqual(["p2"]);
    expect(warnings).toEqual([]);
    stop();
  });

  it("reads the row back when the databases open again, and writes nothing for a change that changes nothing", () => {
    const { user, sqlite } = openUser();
    const stop = bindProgressions(user, () => {});
    progressionStore.getState().add({ id: "p1", path: PATH, sagas: false, deckList: "l1" });
    stop();
    progressionStore.getState().hydrate([]);
    const again = bindProgressions(user, () => {});
    expect(progressionStore.getState().progressions.map((item) => item.id)).toEqual(["p1"]);
    const before = progressionStore.getState().row;
    progressionStore.getState().rename("p1", "   ");
    progressionStore.getState().skip(PATH, "p1", "b", true);
    expect(progressionStore.getState().row).toBe(before);
    expect(stored(user)).toEqual(before);
    again();
    sqlite.close();
  });

  it("reads a row that does not read as no progression", () => {
    const { user } = openUser();
    user.insert(settings).values({ key: PROGRESSION_KEY, value: { progressions: 4 } }).run();
    const stop = bindProgressions(user, () => {});
    expect(progressionStore.getState().progressions).toEqual([]);
    stop();
  });
});

describe("the collection of a progression", () => {
  it("is answered by collectionOf with the packs that are not in the pool, and is never saved", () => {
    const computed = progressionCollection({ id: "p1", name: "Progression", sagas: false, cards: "pack", start: "a" }, PATH, "a", false, ["P1", "P2", "P3"]);
    collectionStore.getState().setComputed([computed]);
    const state = collectionStore.getState();
    const read = collectionOf({ active: state.active, collections: state.collections, computed: state.computed }, progressionCollectionId("p1"));
    expect(read.notOwned).toEqual(["P2", "P3"]);
    // A saved collection and the active one are as they were; an id no collection names reads as the active one.
    expect(collectionOf(state, "main").id).toBe("main");
    expect(collectionOf({ active: state.active, collections: state.collections }, progressionCollectionId("p1")).id).toBe("main");
  });
});
