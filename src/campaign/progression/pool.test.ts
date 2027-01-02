import { describe, expect, it } from "vitest";

import { progressionPath } from "./paths.ts";
import { broughtBy, deckInPool, openedSteps, poolOf, poolProblems, poolsOf, progressionCollection, progressionCollectionId, reachOf, stepsOf, type PoolChoices } from "./pool.ts";
import type { CardsOpen } from "./row.ts";
import { CYCLES, NIGHTMARES, PATH } from "./test-kit.ts";

const by = (cards: CardsOpen, sagas: boolean, fanMade = false, start = "a"): PoolChoices => ({ sagas, fanMade, cards, start });

const PACKS: Record<string, string[]> = { early: ["P1"], late: ["P3"], both: ["P3", "P1"], none: [] };
const packsOf = (code: string): readonly string[] | undefined => PACKS[code];

describe("the pool of a progression", () => {
  it("is every pack of the steps up to the step, each once", () => {
    expect(poolOf(PATH, "a", by("pack", false))).toEqual(["P1"]);
    expect(poolOf(PATH, "o", by("pack", false))).toEqual(["P1", "P2"]);
    expect(poolOf(PATH, "c", by("pack", false))).toEqual(["P1", "P2", "P3"]);
  });

  it("holds only the Core Set at The Dark of Mirkwood after the Core Set, by pack and by cycle", () => {
    const path = progressionPath("original-mirkwood");
    for (const cards of ["pack", "cycle"] as const) {
      expect(poolOf(path, "the-dark-of-mirkwood", by(cards, true, false, "core-set"))).toEqual(["Core"]);
      expect(reachOf(path, "the-dark-of-mirkwood", by(cards, true, false, "core-set"))).toEqual({ step: "The Dark of Mirkwood", cycle: null });
    }
  });

  it("opens every pack up to Encounter at Amon Dîn at the Core Set Nightmare Decks", () => {
    const path = progressionPath("original-nightmare");
    const original = progressionPath("original");
    for (const cards of ["pack", "cycle"] as const) {
      // A progression that begins there has what one from the Core Set has at that quest: by cycle, the whole of Against the Shadow.
      expect(poolOf(path, "nightmare-core-set", by(cards, true, false, "nightmare-core-set")).sort()).toEqual(poolOf(original, "encounter-at-amon-din", by(cards, true, false, "core-set")).sort());
    }
  });

  it("has the packs of a Saga Expansion only with the sagas on, and of a fan-made step only while fan-made content is on", () => {
    expect(poolOf(PATH, "c", by("pack", true))).toEqual(["P1", "P2", "PS", "P3"]);
    expect(poolOf(PATH, "f", by("pack", false, true))).toEqual(["P1", "P2", "P3", "PF"]);
    expect(() => poolOf(PATH, "s", by("pack", false))).toThrow();
    expect(() => poolOf(PATH, "f", by("pack", false))).toThrow();
    expect(stepsOf(PATH, { sagas: false, fanMade: false }).map((step) => step.id)).toEqual(["a", "b", "o", "c"]);
  });

  it("reads the real path: the Core Set first, and no saga pack without the sagas", () => {
    const path = progressionPath("original");
    expect(poolOf(path, "core-set", by("pack", false))).toEqual(["Core"]);
    expect(poolOf(path, "khazad-dum", by("pack", false))).not.toContain("OHaUH");
    expect(poolOf(path, "heirs-of-numenor", by("pack", true))).toContain("OHaUH");
    expect(poolOf(path, "heirs-of-numenor", by("pack", false))).not.toContain("OHaUH");
  });
});

describe("player cards by cycle", () => {
  it("opens the packs of a whole cycle at its first step, and none at its later ones", () => {
    const opened = (cards: CardsOpen) => openedSteps(CYCLES, by(cards, true)).map((one) => [one.step.id, ...one.packs]);
    expect(opened("cycle")).toEqual([["a", "P1"], ["b", "P2", "P3"], ["o", "PO"], ["s", "PS"], ["c"], ["d", "P4"]]);
    expect(opened("pack")).toEqual([["a", "P1"], ["b", "P2"], ["o", "PO"], ["s", "PS"], ["c", "P3"], ["d", "P4"]]);
  });

  it("keeps the cycle open at the products released inside it, whose own packs wait for their step", () => {
    expect(poolOf(CYCLES, "a", by("cycle", true))).toEqual(["P1"]);
    expect(poolOf(CYCLES, "b", by("cycle", true))).toEqual(["P1", "P2", "P3"]);
    expect(poolOf(CYCLES, "s", by("cycle", true))).toEqual(["P1", "P2", "P3", "PO", "PS"]);
    expect(poolOf(CYCLES, "c", by("cycle", false))).toEqual(["P1", "P2", "P3", "PO"]);
  });

  it("says how far the pool goes: the cycle only while the pool holds its later packs", () => {
    const reach = (step: string, cards: CardsOpen) => reachOf(CYCLES, step, by(cards, true));
    expect(reach("a", "cycle")).toEqual({ step: "A", cycle: null });
    expect(reach("b", "cycle")).toEqual({ step: "B", cycle: "x" });
    expect(reach("s", "cycle")).toEqual({ step: "S", cycle: "x" });
    expect(reach("c", "cycle")).toEqual({ step: "C", cycle: null });
    expect(reach("b", "pack")).toEqual({ step: "B", cycle: null });
    expect(progressionCollection({ id: "p1", name: "x", sagas: false, cards: "cycle", start: "a" }, CYCLES, "b", false, ["P1", "P2", "P3", "P4"])).toMatchObject({ notOwned: ["P4"], through: { step: "B", cycle: "x" } });
  });

  it("names the last step before a Nightmare step as how far its pool goes, by pack, by cycle and at a start there", () => {
    expect(reachOf(NIGHTMARES, "n", by("pack", true))).toEqual({ step: "B", cycle: null });
    const path = progressionPath("original-nightmare");
    const amon = "Encounter at Amon Dîn";
    const step = "nightmare-core-set";
    expect(reachOf(path, step, by("pack", true, false, "core-set"))).toEqual({ step: amon, cycle: null });
    // By cycle the pool holds the rest of Against the Shadow, whether the progression came from the Core Set or begins at the Nightmare step.
    for (const start of ["core-set", step]) expect(reachOf(path, step, by("cycle", true, false, start))).toEqual({ step: amon, cycle: "against-the-shadow" });
    expect(reachOf(path, step, by("pack", true, false, step))).toEqual({ step: amon, cycle: null });
  });

  it("opens the rest of a cycle at the step a progression began at inside it, a step of the cycle or a product released inside it", () => {
    const opened = (start: string) => openedSteps(CYCLES, by("cycle", true, false, start)).map((one) => [one.step.id, ...one.packs]);
    expect(opened("c")).toEqual([["a", "P1"], ["b", "P2"], ["o", "PO"], ["s", "PS"], ["c", "P3"], ["d", "P4"]]);
    expect(opened("s")).toEqual([["a", "P1"], ["b", "P2"], ["o", "PO"], ["s", "P3", "PS"], ["c"], ["d", "P4"]]);
    const path = progressionPath("original");
    const late = openedSteps(path, by("cycle", false, false, "the-dead-marshes"));
    expect(late.find((one) => one.step.id === "the-dead-marshes")?.packs).toEqual(["TDM", "RtM"]);
    // The pool there is the one a progression from the first step has.
    expect(poolOf(path, "the-dead-marshes", by("cycle", false, false, "the-dead-marshes")).sort()).toEqual(poolOf(path, "the-dead-marshes", by("cycle", false)).sort());
  });

  it("on the real path, The Hunt for Gollum opens Shadows of Mirkwood and the Core Set opens itself alone", () => {
    const path = progressionPath("original");
    expect(poolOf(path, "core-set", by("cycle", true))).toEqual(["Core"]);
    expect(poolOf(path, "the-hunt-for-gollum", by("cycle", true))).toEqual(["Core", "HfG", "CatC", "JtR", "HoEM", "TDM", "RtM"]);
    // Khazad-dûm brings the Dwarrowdelf packs; a Hobbit box inside a later cycle opens at its own step only.
    expect(poolOf(path, "khazad-dum", by("cycle", true))).toContain("SaF");
    expect(poolOf(path, "heirs-of-numenor", by("cycle", true))).toContain("TMV");
    expect(poolOf(path, "heirs-of-numenor", by("cycle", true))).not.toContain("OtD");
  });

  it("holds every pack that pack by pack holds at each step of the real path, and the same packs at its end", () => {
    const path = progressionPath("original");
    const packs = poolsOf(path, by("pack", true, true));
    const cycles = poolsOf(path, by("cycle", true, true));
    packs.forEach((pool, at) => expect([...pool].filter((pack) => !cycles[at]?.has(pack))).toEqual([]));
    expect([...(cycles.at(-1) ?? [])].sort()).toEqual([...(packs.at(-1) ?? [])].sort());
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
    const collection = progressionCollection({ id: "p1", name: "My run", sagas: false, cards: "pack", start: "a" }, PATH, "b", false, universe);
    expect(collection).toEqual({ id: progressionCollectionId("p1"), name: "My run", notOwned: ["Other", "P3", "PS"], fanMadeOn: [], through: { step: "B", cycle: null } });
  });

  it("owns a Saga Expansion's pack only with the sagas on", () => {
    expect(progressionCollection({ id: "p1", name: "x", sagas: true, cards: "pack", start: "a" }, PATH, "c", false, universe).notOwned).toEqual(["Other"]);
  });

  it("turns a fan-made pack of the pool on, and never lists it as switched off", () => {
    const collection = progressionCollection({ id: "p1", name: "x", sagas: false, cards: "pack", start: "a" }, PATH, "f", true, [...universe, "PF"]);
    expect(collection.fanMadeOn).toEqual(["PF"]);
    expect(collection.through).toEqual({ step: "F", cycle: null });
    expect(collection.notOwned).not.toContain("PF");
    expect(progressionCollection({ id: "p1", name: "x", sagas: false, cards: "pack", start: "a" }, PATH, "c", false, [...universe, "PF"]).notOwned).not.toContain("PF");
  });
});
