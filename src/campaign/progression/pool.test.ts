import { describe, expect, it } from "vitest";

import { progressionPath } from "./paths.ts";
import { broughtBy, deckInPool, poolOf, poolProblems, progressionCollection, progressionCollectionId, stepsOf } from "./pool.ts";
import { PATH } from "./test-kit.ts";

const PACKS: Record<string, string[]> = { early: ["P1"], late: ["P3"], both: ["P3", "P1"], none: [] };
const packsOf = (code: string): readonly string[] | undefined => PACKS[code];

describe("the pool of a progression", () => {
  it("is every pack of the steps up to the step, each once", () => {
    expect(poolOf(PATH, "a", false)).toEqual(["P1"]);
    expect(poolOf(PATH, "o", false)).toEqual(["P1", "P2"]);
    expect(poolOf(PATH, "c", false)).toEqual(["P1", "P2", "P3"]);
  });

  it("has the packs of a Saga Expansion only with the sagas on, and of a fan-made step only while fan-made content is on", () => {
    expect(poolOf(PATH, "c", true)).toEqual(["P1", "P2", "PS", "P3"]);
    expect(poolOf(PATH, "f", false, true)).toEqual(["P1", "P2", "P3", "PF"]);
    expect(() => poolOf(PATH, "s", false)).toThrow();
    expect(() => poolOf(PATH, "f", false)).toThrow();
    expect(stepsOf(PATH, { sagas: false, fanMade: false }).map((step) => step.id)).toEqual(["a", "b", "o", "c"]);
  });

  it("reads the real path: the Core Set first, and no saga pack without the sagas", () => {
    const path = progressionPath("original");
    expect(poolOf(path, "core-set", false)).toEqual(["Core"]);
    expect(poolOf(path, "khazad-dum", false)).not.toContain("OHaUH");
    expect(poolOf(path, "heirs-of-numenor", true)).toContain("OHaUH");
    expect(poolOf(path, "heirs-of-numenor", false)).not.toContain("OHaUH");
  });
});

describe("the gate", () => {
  const pool = new Set(["P1", "P2"]);

  it("returns the cards of a deck that no pack of the pool prints, heroes first, each once", () => {
    expect(deckInPool(["late"], ["early", "late", "late"], pool, packsOf)).toEqual(["late"]);
    expect(deckInPool(["early"], ["late", "none", "unknown"], pool, packsOf)).toEqual(["late", "none", "unknown"]);
    expect(deckInPool(["early"], ["early"], pool, packsOf)).toEqual([]);
  });

  it("keeps a card printed in an early and a late pack", () => {
    expect(deckInPool(["both"], ["both"], pool, packsOf)).toEqual([]);
  });

  it("holds the loot and the cards set aside to the pool as well as the deck", () => {
    expect(broughtBy({ heroes: ["early"], deck: ["early"], loot: ["late"] })).toEqual({ heroes: ["early"], cards: ["early", "late"] });
    const refusals = poolProblems([{ heroes: ["early"], deck: ["early"], loot: ["late"] }], pool, packsOf, (code) => code.toUpperCase());
    expect(refusals).toHaveLength(1);
    expect(refusals[0]?.message).toContain("LATE");
    expect(poolProblems([{ heroes: ["early"], deck: ["early"] }], pool, packsOf, String)).toEqual([]);
  });

  it("names the seat of a two-handed deal", () => {
    const refusals = poolProblems([{ heroes: ["early"], deck: [] }, { heroes: ["late"], deck: [] }], pool, packsOf, String);
    expect(refusals).toHaveLength(1);
    expect(refusals[0]?.message).toContain("Seat 2");
  });
});

describe("the computed collection", () => {
  const universe = ["P1", "P2", "P3", "PS", "Other"];

  it("switches off every pack of the universe that is not in the pool", () => {
    const collection = progressionCollection({ id: "p1", name: "My run" }, PATH, "b", false, false, universe);
    expect(collection).toEqual({ id: progressionCollectionId("p1"), name: "My run", notOwned: ["Other", "P3", "PS"], fanMadeOn: [], through: "B" });
  });

  it("owns a Saga Expansion's pack only with the sagas on", () => {
    expect(progressionCollection({ id: "p1", name: "x" }, PATH, "c", true, false, universe).notOwned).toEqual(["Other"]);
  });

  it("turns a fan-made pack of the pool on, and never lists it as switched off", () => {
    const collection = progressionCollection({ id: "p1", name: "x" }, PATH, "f", false, true, [...universe, "PF"]);
    expect(collection.fanMadeOn).toEqual(["PF"]);
    expect(collection.through).toBe("F");
    expect(collection.notOwned).not.toContain("PF");
    expect(progressionCollection({ id: "p1", name: "x" }, PATH, "c", false, false, [...universe, "PF"]).notOwned).not.toContain("PF");
  });
});
