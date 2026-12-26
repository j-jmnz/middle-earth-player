// The progressions' computed collections (computed.ts): the pool at the step reached, pushed into the collection store with the progressions and the runs.
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";

import migrations from "../../../drizzle/migrations";
import { progressionPath } from "../../campaign/progression/paths";
import { progressionCollectionId } from "../../campaign/progression/pool";
import { collectionOf } from "../collection/collections";
import { collectionStore } from "../collection/store";
import { collectionPacks } from "../collection/sets";
import { progressionStore } from "../data/progression-store";
import { notifyRunsChanged } from "../data/runs-changed";
import { wordsNow } from "../../ui/words";
import { computedCollections, startProgressionCollections } from "./computed";
import { reachWord } from "./step-words";

function openUser() {
  const sqlite = new Database(":memory:");
  for (const entry of migrations.journal.entries) {
    const key = `m${entry.idx.toString().padStart(4, "0")}` as keyof typeof migrations.migrations;
    for (const statement of migrations.migrations[key].split("--> statement-breakpoint")) if (statement.trim()) sqlite.exec(statement.trim());
  }
  return drizzle(sqlite);
}

const path = progressionPath("original");
const added = (id: string) => progressionStore.getState().add({ id, path, sagas: false, deckList: `list-${id}` });

afterEach(() => {
  progressionStore.getState().hydrate([]);
  collectionStore.getState().setComputed([]);
});

describe("the computed collections", () => {
  it("holds, for each progression, every official pack outside its pool at the step it has reached", () => {
    added("p1");
    const [first] = computedCollections(progressionStore.getState().progressions, [], false, collectionPacks());
    expect(first?.id).toBe(progressionCollectionId("p1"));
    expect(first?.notOwned).not.toContain("Core");
    expect(first?.notOwned).toContain("HfG");
  });

  it("holds the packs of the whole cycle from its first step when the cards open by cycle, and says how far they go", () => {
    progressionStore.getState().add({ id: "p1", path, sagas: false, cards: "cycle", start: "the-hunt-for-gollum", deckList: "list-p1" });
    const [first] = computedCollections(progressionStore.getState().progressions, [], false, collectionPacks());
    expect(first?.notOwned).not.toContain("RtM");
    expect(first?.notOwned).toContain("KD");
    expect(first?.through && reachWord(first.through, wordsNow())).toBe("The Hunt for Gollum and all of Shadows of Mirkwood");
  });

  it("leaves out a progression whose path the data does not hold", () => {
    const row = { id: "p9", name: "Progression", path: "gone", sagas: false, cards: "pack" as const, start: "x", skipped: [], deckList: "l" };
    expect(computedCollections([row], [], false, collectionPacks())).toEqual([]);
  });
});

describe("keeping the collection store current", () => {
  it("computes at the start, after a progression is added, and again after a run is written", () => {
    const user = openUser();
    const stop = startProgressionCollections(user);
    expect(collectionStore.getState().computed).toEqual([]);
    added("p1");
    expect(collectionStore.getState().computed.map((item) => item.id)).toEqual([progressionCollectionId("p1")]);
    const state = collectionStore.getState();
    expect(collectionOf({ active: state.active, collections: state.collections, computed: state.computed }, progressionCollectionId("p1")).notOwned).toContain("HfG");
    notifyRunsChanged();
    expect(collectionStore.getState().computed).toHaveLength(1);
    progressionStore.getState().remove("p1");
    expect(collectionStore.getState().computed).toEqual([]);
    stop();
    added("p2");
    expect(collectionStore.getState().computed).toEqual([]);
  });
});
