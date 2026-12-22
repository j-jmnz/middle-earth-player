import { describe, expect, it } from "vitest";

import { inRanges, pickBound, rangeCount, rangeWords, sortBy, sortCards, sortedBy, sortedStat, sortWords, statOf, statOptions, type StatCard } from "./stats.ts";

function row(code: string, stats: Partial<StatCard>): StatCard & { code: string } {
  return { code, cost: null, threat: null, ...stats };
}

const rows = [
  row("beorn", { cost: "6", willpower: 1, attack: 3, defense: 1, health: 6 }),
  row("courage", { cost: "2" }),
  row("aragorn", { threat: 12, willpower: 2, attack: 3, defense: 2, health: 5 }),
  row("x-cost", { cost: "X" }),
  row("spearman", { cost: "2", willpower: 0, attack: 1, defense: 1, health: 1 }),
];

describe("statOf", () => {
  it("reads a printed number, and no number for a cost of X or a stat the card does not print", () => {
    expect(statOf(rows[0] as StatCard, "cost")).toBe(6);
    expect(statOf(rows[3] as StatCard, "cost")).toBeNull();
    expect(statOf(rows[1] as StatCard, "attack")).toBeNull();
    expect(statOf(rows[2] as StatCard, "threat")).toBe(12);
  });
});

describe("ranges", () => {
  it("keeps a card inside every range set, and no card without the stat", () => {
    expect(rows.filter((card) => inRanges(card, { attack: { min: 2, max: null } })).map((card) => card.code)).toEqual(["beorn", "aragorn"]);
    expect(rows.filter((card) => inRanges(card, { cost: { min: null, max: 2 } })).map((card) => card.code)).toEqual(["courage", "spearman"]);
    expect(rows.filter((card) => inRanges(card, { attack: { min: 3, max: 3 }, health: { min: 6, max: null } })).map((card) => card.code)).toEqual(["beorn"]);
  });

  it("says a range in words and counts only the ranges with a bound", () => {
    expect(rangeWords(undefined)).toBe("Any");
    expect(rangeWords({ min: null, max: null })).toBe("Any");
    expect(rangeWords({ min: 2, max: 2 })).toBe("2");
    expect(rangeWords({ min: 2, max: 4 })).toBe("2 to 4");
    expect(rangeWords({ min: 2, max: null })).toBe("2 or more");
    expect(rangeWords({ min: null, max: 0 })).toBe("0 or less");
    expect(rangeCount({ cost: { min: null, max: null }, attack: { min: 1, max: null } })).toBe(1);
  });

  it("moves the other bound when a pick would cross it, so a range is never empty", () => {
    expect(pickBound(undefined, "min", 2)).toEqual({ min: 2, max: null });
    expect(pickBound({ min: 1, max: 3 }, "min", 5)).toEqual({ min: 5, max: 5 });
    expect(pickBound({ min: 4, max: 6 }, "max", 2)).toEqual({ min: 2, max: 2 });
    expect(pickBound({ min: 4, max: 6 }, "max", null)).toEqual({ min: 4, max: null });
  });

  it("lists the printed values low to high", () => {
    expect(statOptions(rows, "cost")).toEqual([2, 6]);
    expect(statOptions(rows, "willpower")).toEqual([0, 1, 2]);
  });
});

describe("sort", () => {
  it("keeps the order given by name", () => {
    expect(sortCards(rows, sortBy("name"))).toBe(rows);
  });

  it("puts the strongest first for a combat stat and the cheapest first for cost, with ties in the order given", () => {
    expect(sortBy("attack")).toEqual({ key: "attack", desc: true });
    expect(sortBy("cost")).toEqual({ key: "cost", desc: false });
    expect(sortCards(rows, sortBy("attack")).map((card) => card.code)).toEqual(["beorn", "aragorn", "spearman", "courage", "x-cost"]);
    expect(sortCards(rows, sortBy("cost")).map((card) => card.code)).toEqual(["courage", "spearman", "beorn", "aragorn", "x-cost"]);
  });

  it("puts the cards without the stat last in either direction", () => {
    expect(sortCards(rows, { key: "cost", desc: true }).map((card) => card.code)).toEqual(["beorn", "courage", "spearman", "aragorn", "x-cost"]);
  });

  it("shows the sorted number on a card and says the order", () => {
    expect(sortedStat(rows[0] as StatCard, sortBy("health"))).toBe("6");
    expect(sortedStat(rows[1] as StatCard, sortBy("health"))).toBeNull();
    expect(sortedStat(rows[0] as StatCard, sortBy("name"))).toBeNull();
    expect(sortWords(sortBy("name"))).toBe("Sort, by name");
    expect(sortWords(sortBy("health"))).toBe("Sort, by hit points, high first");
    expect(sortedBy(sortBy("name"))).toBe("Name");
    expect(sortedBy(sortBy("cost"))).toBe("Cost ↑");
    expect(sortedBy(sortBy("health"))).toBe("Hit points ↓");
  });
});
