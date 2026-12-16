// The fellowship's facts from two faces (docs/design-system.md, Online play).
import { describe, expect, it } from "vitest";

import { fellowshipOf, type FellowshipCard } from "./fellowship.ts";
import type { Face } from "./protocol/index.ts";

const CARDS: Record<string, FellowshipCard> = {
  a: { name: "Aragorn", type: "hero", sphere: "leadership", isUnique: true },
  a2: { name: "Aragorn", type: "hero", sphere: "tactics", isUnique: true },
  g: { name: "Gimli", type: "hero", sphere: "tactics", isUnique: true },
  l: { name: "Legolas", type: "hero", sphere: "lore", isUnique: true },
  f: { name: "Frodo", type: "hero", sphere: "baggins", isUnique: true },
  b: { name: "Beregond", type: "ally", sphere: "leadership", isUnique: true },
  b2: { name: "Beregond", type: "ally", sphere: "leadership", isUnique: true },
  e: { name: "Elrond", type: "ally", sphere: "lore", isUnique: true },
  s: { name: "Sneak Attack", type: "event", sphere: "leadership", isUnique: false },
};
const cardOf = (code: string) => CARDS[code];
const face = (heroes: string[], threat: number, cards?: [string, number][]): Face => ({ heroes, threat, shared: [], ...(cards ? { cards } : {}) });

describe("the fellowship's facts", () => {
  it("counts the heroes of each sphere in the printed order and keeps the two threats", () => {
    const facts = fellowshipOf([face(["a", "g", "l"], 29), face(["f", "g"], 20)], cardOf);
    expect(facts.spheres).toEqual([
      { sphere: "leadership", count: 1 },
      { sphere: "lore", count: 1 },
      { sphere: "tactics", count: 2 },
      { sphere: "baggins", count: 1 },
    ]);
    expect(facts.threats).toEqual([29, 20]);
  });

  it("names a hero both decks hold by its title, whichever card it is", () => {
    expect(fellowshipOf([face(["a", "g"], 20), face(["a2"], 10)], cardOf).sharedHeroes).toEqual(["Aragorn"]);
    expect(fellowshipOf([face(["a"], 10), face(["g"], 10)], cardOf).sharedHeroes).toEqual([]);
  });

  it("reads the unique cards both decks hold only when both faces list their cards", () => {
    const first = face(["a"], 10, [["b", 1], ["e", 2], ["s", 3], ["g", 1]]);
    const second = face(["l"], 10, [["b2", 1], ["s", 3], ["g", 1]]);
    expect(fellowshipOf([first, second], cardOf).uniques).toEqual(["Beregond"]);
    expect(fellowshipOf([first, face(["l"], 10)], cardOf).uniques).toBeNull();
    expect(fellowshipOf([face(["a"], 10), face(["l"], 10)], cardOf).uniques).toBeNull();
  });

  it("copes with a card the world does not know", () => {
    const facts = fellowshipOf([face(["zz"], 5, [["yy", 1]]), face(["qq"], 6, [["yy", 1]])], cardOf);
    expect(facts.spheres).toEqual([]);
    expect(facts.uniques).toEqual([]);
  });
});
