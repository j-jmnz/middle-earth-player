// The Feats screen's two levels as pure models (cabinet.ts): a family's tile (its counts and the stack of badges), Latest, a family's page for the Show choice and the search results grouped by family.
import { describe, expect, it } from "vitest";

import { FEATS, TIERS } from "../../campaign/feats/catalogue";
import { COLUMNS, familyPage, rightPane, familyTiles, fillersOf, inLines, isTier, latestIds, LATEST_SIZE, pageItems, pageRows, resultCount, resultGroups, resultItems, STACK_SIZE } from "./cabinet";
import { meterAccess } from "./words";

const ofTier = (tier: string) => FEATS.filter((feat) => feat.tier === tier).map((feat) => feat.id);
const at = (ids: readonly string[]) => new Map(ids.map((id, index) => [id, 1_000 + index]));

describe("a family's tile", () => {
  it("has one tile for each family in the catalogue's order, with its own count and its size", () => {
    const tiles = familyTiles(FEATS, []);
    expect(tiles.map((tile) => tile.tier)).toEqual([...TIERS]);
    for (const tile of tiles) {
      expect(tile.total, tile.tier).toBe(ofTier(tile.tier).length);
      expect(tile.earned, tile.tier).toBe(0);
    }
    // Mithril is one feat: its tile says "0 of 1" and "1 of 1".
    expect(tiles.at(-1)).toMatchObject({ tier: "mithril", total: 1, earned: 0 });
    expect(familyTiles(FEATS, ofTier("mithril")).at(-1)).toMatchObject({ earned: 1, total: 1 });
  });

  it("counts a family's feats earned and nothing of another family", () => {
    const silver = ofTier("silver");
    const tiles = familyTiles(FEATS, [silver[0] ?? "", silver[1] ?? "", ofTier("stone")[0] ?? ""]);
    expect(tiles.find((tile) => tile.tier === "silver")?.earned).toBe(2);
    expect(tiles.find((tile) => tile.tier === "stone")?.earned).toBe(1);
    expect(tiles.find((tile) => tile.tier === "gold")?.earned).toBe(0);
  });

  it("stacks up to three badges, the feats earned first (the latest first) and then the feats not earned in the catalogue's order", () => {
    const silver = ofTier("silver");
    const order = [silver[4] ?? "", silver[2] ?? ""];
    const tile = familyTiles(FEATS, order).find((one) => one.tier === "silver");
    expect(tile?.stack).toEqual([{ featId: silver[2] }, { featId: silver[4] }, { featId: silver[0] }]);
    expect(familyTiles(FEATS, []).find((one) => one.tier === "silver")?.stack.map((badge) => badge.featId)).toEqual(silver.slice(0, STACK_SIZE));
    for (const one of familyTiles(FEATS, FEATS.map((feat) => feat.id))) {
      expect(one.stack.length, one.tier).toBe(Math.min(STACK_SIZE, one.total));
    }
    // Mithril's stack is its one badge.
    expect(familyTiles(FEATS, []).at(-1)?.stack).toHaveLength(1);
  });

  it("gives the meter the reading of a progress bar, from 0 to the family's size", () => {
    expect(meterAccess(7, 18)).toEqual({ accessibilityRole: "progressbar", accessibilityValue: { min: 0, max: 18, now: 7, text: "7 of 18 earned" } });
    expect(meterAccess(0, 1).accessibilityValue).toEqual({ min: 0, max: 1, now: 0, text: "0 of 1 earned" });
  });
});

describe("Latest", () => {
  const stamps = (ids: readonly string[]) => new Map(ids.map((id, index) => [id, 1_000 + index]));

  it("is the last four feats earned, the newest first, and empty when none is earned", () => {
    expect(latestIds([], new Map())).toEqual([]);
    expect(latestIds(["a", "b"], stamps(["a", "b"]))).toEqual(["b", "a"]);
    const six = ["a", "b", "c", "d", "e", "f"];
    expect(latestIds(six, stamps(six))).toEqual(["f", "e", "d", "c"]);
    expect(latestIds(six, stamps(six))).toHaveLength(LATEST_SIZE);
  });

  it("sorts by the time earned, and takes the row's place only to break a tie", () => {
    // A row written late with an older time (a restore) is not the newest.
    expect(latestIds(["a", "b", "c"], new Map([["a", 3_000], ["b", 1_000], ["c", 2_000]]))).toEqual(["a", "c", "b"]);
    expect(latestIds(["a", "b", "c"], new Map([["a", 500], ["b", 500], ["c", 500]]))).toEqual(["c", "b", "a"]);
  });
});

describe("a family's page", () => {
  const silver = ofTier("silver");
  const earned = at([silver[1] ?? "", silver[3] ?? ""]);

  it("counts the whole family and lists its feats in the catalogue's order for All", () => {
    const page = familyPage(FEATS, "silver", "all", earned);
    expect(page).toMatchObject({ tier: "silver", earned: 2, total: silver.length });
    expect(page.cells.map((cell) => cell.feat.id)).toEqual(silver);
    expect(page.cells.find((cell) => cell.feat.id === silver[1])?.earnedAt).toBe(1_000);
    expect(page.cells.find((cell) => cell.feat.id === silver[0])?.earnedAt).toBeNull();
  });

  it("shows only the feats earned, or only those not earned, and keeps the count of the whole family", () => {
    const only = familyPage(FEATS, "silver", "earned", earned);
    expect(only.cells.map((cell) => cell.feat.id)).toEqual([silver[1], silver[3]]);
    expect(only.earned).toBe(2);
    const ahead = familyPage(FEATS, "silver", "ahead", earned);
    expect(ahead.cells.map((cell) => cell.feat.id)).toEqual(silver.filter((id) => id !== silver[1] && id !== silver[3]));
    expect(ahead.total).toBe(silver.length);
    expect(familyPage(FEATS, "silver", "earned", new Map()).cells).toEqual([]);
  });

  it("lays its cells out in lines of three", () => {
    const items = pageItems(familyPage(FEATS, "silver", "all", earned).cells);
    expect(items.every((item) => item.type === "line" && item.cells.length <= COLUMNS)).toBe(true);
    expect(items.flatMap((item) => (item.type === "line" ? item.cells : [])).map((cell) => cell.feat.id)).toEqual(silver);
    expect(items.slice(0, -1).every((item) => item.type === "line" && item.cells.length === COLUMNS)).toBe(true);
  });

  it("lays its cells out as one row each, in the same order and under the same Show choice", () => {
    const cells = familyPage(FEATS, "silver", "ahead", earned).cells;
    const rows = pageRows(cells);
    expect(rows.every((item) => item.type === "row")).toBe(true);
    expect(rows.map((item) => (item.type === "row" ? item.cell.feat.id : ""))).toEqual(cells.map((cell) => cell.feat.id));
    expect(new Set(rows.map((item) => item.id)).size).toBe(rows.length);
  });

  it("cuts items into lines and counts the places a short line leaves empty", () => {
    expect(inLines([1, 2, 3, 4, 5, 6, 7], 3)).toEqual([[1, 2, 3], [4, 5, 6], [7]]);
    expect(inLines([], 3)).toEqual([]);
    expect(fillersOf([7], COLUMNS)).toBe(COLUMNS - 1);
    expect(fillersOf([1, 2, 3], COLUMNS)).toBe(0);
  });

  it("knows a family from an address", () => {
    expect(isTier("silver")).toBe(true);
    expect(isTier("brass")).toBe(false);
    expect(isTier(null)).toBe(false);
  });
});

describe("the search results", () => {
  it("find nothing for a query with no word", () => {
    expect(resultGroups(FEATS, "", new Map())).toEqual([]);
    expect(resultGroups(FEATS, "  ", new Map())).toEqual([]);
  });

  it("group the matches of every family under its heading, in the catalogue's order, and leave out a family with none", () => {
    const groups = resultGroups(FEATS, "slayer", new Map());
    expect(groups.length).toBeGreaterThan(0);
    const tiers = groups.map((group) => group.tier);
    expect(tiers).toEqual(TIERS.filter((tier) => tiers.includes(tier)));
    for (const group of groups) expect(group.cells.length, group.tier).toBeGreaterThan(0);
    const wide = resultGroups(FEATS, "win", new Map());
    expect(wide.length).toBeGreaterThan(1);
    expect(resultCount(wide)).toBe(FEATS.filter((feat) => `${feat.name} ${feat.description}`.toLowerCase().includes("win")).length);
  });

  it("carry the date of a feat earned, and ignore Show", () => {
    const hunters = FEATS.find((feat) => feat.name === "The Three Hunters");
    const groups = resultGroups(FEATS, "three hunters", at([hunters?.id ?? ""]));
    expect(groups[0]?.cells[0]).toMatchObject({ earnedAt: 1_000 });
  });

  it("lay out as a family heading over lines of three", () => {
    const items = resultItems(resultGroups(FEATS, "win", new Map()));
    expect(items[0]?.type).toBe("head");
    for (const [index, item] of items.entries()) {
      if (item.type === "line") expect(item.cells.length).toBeLessThanOrEqual(COLUMNS);
      if (index > 0 && item.type === "head") expect(items[index - 1]?.type).toBe("line");
    }
    expect(new Set(items.map((item) => item.id)).size).toBe(items.length);
  });

  it("fills the right pane of an expanded window with the lists on Achievements, the results under a query, else the family", () => {
    expect(rightPane(true, false)).toBe("lists");
    expect(rightPane(true, true)).toBe("lists");
    expect(rightPane(false, true)).toBe("results");
    expect(rightPane(false, false)).toBe("family");
  });
});
