// The named collections' saved row (src/screens/collection/collections.ts): an older row is one collection, a bad row never hides a card, and the
// active collection's switches stay at the top level for an older build.
import { describe, expect, it } from "vitest";

import { parseCollection } from "../../catalog/collection";
import { addCollection, cleanName, collectionOf, collectionsRow, parseCollections, removeCollection } from "./collections";

describe("named collections", () => {
  it("reads a row from before named collections, or none, as one collection", () => {
    expect(parseCollections({ notOwned: ["WoE", "Core", "Core"], fanMadeOn: ["CoE"] })).toEqual({
      active: "main",
      collections: [{ id: "main", name: "My collection", notOwned: ["Core", "WoE"], fanMadeOn: ["CoE"] }],
    });
    expect(parseCollections(null).collections[0]?.notOwned).toEqual([]);
    expect(parseCollections({ active: "x", collections: [] }).collections).toHaveLength(1);
  });

  it("keeps each readable collection once and falls back to the first for an unknown active id", () => {
    const parsed = parseCollections({
      active: "gone",
      collections: [
        { id: "a", name: "  ", notOwned: [] },
        { id: "a", name: "Twice", notOwned: ["Core"] },
        { id: "b", name: "Progression", notOwned: ["HfG"], fanMadeOn: [] },
      ],
    });
    expect(parsed.active).toBe("a");
    expect(parsed.collections.map((item) => item.name)).toEqual(["My collection", "Progression"]);
  });

  it("saves the active collection's switches where an older build reads them", () => {
    const state = addCollection(parseCollections(null), "b", "Progression", ["HfG"]);
    const row = collectionsRow(state);
    expect(parseCollection(row)).toEqual(["HfG"]);
    expect(parseCollections(row)).toEqual(state);
  });

  it("finds a deck list's collection, or the active one when it is gone", () => {
    const state = addCollection(parseCollections(null), "b", "Progression", ["HfG"]);
    expect(collectionOf(state, "main").notOwned).toEqual([]);
    expect(collectionOf(removeCollection(state, "main"), "main").id).toBe("b");
    expect(removeCollection(removeCollection(state, "main"), "b").collections).toHaveLength(1);
  });

  it("cleans a typed name", () => {
    expect(cleanName("  One   core  ")).toBe("One core");
    expect(cleanName("   ")).toBeNull();
    expect(cleanName("x".repeat(60))).toHaveLength(40);
  });
});

describe("a computed collection", () => {
  const computed = [{ id: "progression:p1", name: "Progression", notOwned: ["P2"], fanMadeOn: [] }];

  it("is answered by its id, and the same object each time", () => {
    const state = { ...parseCollections(null), computed };
    expect(collectionOf(state, "progression:p1")).toBe(computed[0]);
    expect(collectionOf(state, "progression:p1")).toBe(collectionOf(state, "progression:p1"));
  });

  it("is no saved collection: it is not listed, and the saved row never holds it", () => {
    const state = { ...parseCollections(null), computed };
    expect(state.collections.map((item) => item.id)).toEqual(["main"]);
    expect(JSON.stringify(collectionsRow(state))).not.toContain("progression");
  });

  it("stays while a collection is added or removed", () => {
    const state = { ...parseCollections(null), computed };
    const added = addCollection(state, "c2", "Second", []);
    expect(added.computed).toBe(computed);
    expect(removeCollection(added, "c2").computed).toBe(computed);
  });

  it("reads as the active collection when no computed collection has the id (the progression is gone)", () => {
    expect(collectionOf(parseCollections(null), "progression:gone").id).toBe("main");
  });
});
