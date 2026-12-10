// The flat items of the Feats list (items.ts): what each filter hides, that nothing is sorted or counted, Show more, the closed Nightmare row and the empty result.
import { describe, expect, it } from "vitest";

import { FEATS, TIERS } from "../../campaign/feats/catalogue";
import { featItems, ROWS_SHOWN, shownCount, type ItemsInput } from "./items";

const base: ItemsInput = { catalogue: FEATS, earnedOrder: [], show: "all", kind: "every", columns: 4, expanded: new Set(), nightmareOpen: false, nightmareWon: true, query: "" };
const types = (input: Partial<ItemsInput>) => featItems({ ...base, ...input }).map((item) => item.type);
const ofTier = (tier: string) => FEATS.filter((feat) => feat.tier === tier);

describe("the Feats list's items", () => {
  it("opens with the line that feats are recorded at the end of a game when none is earned, and with Latest after one", () => {
    expect(featItems(base)[0]).toEqual({ type: "none", id: "latest-none" });
    expect(featItems({ ...base, earnedOrder: ["onward", "swift-arrows"] })[0]).toEqual({ type: "latest", id: "latest", featId: "swift-arrows" });
  });

  it("has a section for every tier in the plan's order, each with its first rows and Show more for the rest", () => {
    const items = featItems(base);
    expect(items.filter((item) => item.type === "head").map((item) => (item.type === "head" ? item.tier : ""))).toEqual([...TIERS]);
    for (const tier of TIERS) {
      const rows = items.filter((item) => item.type === "row" && item.id.startsWith("row-") && ofTier(tier).some((feat) => `row-${feat.id}` === item.id));
      expect(rows.length, tier).toBe(Math.min(ROWS_SHOWN, ofTier(tier).length));
      const more = items.find((item) => item.type === "more" && item.tier === tier);
      expect(more?.type === "more" ? more.count : 0, tier).toBe(Math.max(0, ofTier(tier).length - ROWS_SHOWN));
    }
  });

  it("shows every row of a section whose Show more was pressed, and keeps the catalogue's order", () => {
    const items = featItems({ ...base, expanded: new Set(["stone"]) });
    const stone = items.filter((item) => item.type === "row" && ofTier("stone").some((feat) => `row-${feat.id}` === item.id)).map((item) => item.id);
    expect(stone).toEqual(ofTier("stone").map((feat) => `row-${feat.id}`));
    expect(items.some((item) => item.type === "more" && item.tier === "stone")).toBe(false);
  });

  it("puts earned feats on the shelf in the order earned, in lines of the columns, and only the feats ahead in rows", () => {
    const earned = ["swift-arrows", "onward", "lone-wanderer", "the-tale-begins", "shield-wall"];
    const items = featItems({ ...base, earnedOrder: earned, columns: 2, expanded: new Set(TIERS) });
    const shelf = items.filter((item) => item.type === "shelf" && item.tier === "stone");
    expect(shelf.map((item) => (item.type === "shelf" ? item.featIds : []))).toEqual([["swift-arrows", "onward"], ["lone-wanderer", "the-tale-begins"], ["shield-wall"]]);
    const rows = items.filter((item) => item.type === "row").map((item) => item.id);
    for (const id of earned) expect(rows).not.toContain(`row-${id}`);
    const head = items.find((item) => item.type === "head" && item.tier === "stone");
    expect(head?.type === "head" ? head.earned : -1).toBe(5);
  });

  it("filters only hide: Earned drops sections with none and every row, Not earned drops the shelf and full sections, and a filtered section shows all its rows", () => {
    const earned = ["onward"];
    expect(types({ earnedOrder: earned, show: "earned" })).toEqual(["head", "shelf", "clear"]);
    const ahead = featItems({ ...base, earnedOrder: earned, show: "ahead", kind: "stone" });
    expect(ahead.some((item) => item.type === "shelf" || item.type === "more" || item.type === "latest" || item.type === "none")).toBe(false);
    expect(ahead.filter((item) => item.type === "row")).toHaveLength(ofTier("stone").length - 1);
    expect(ahead.at(-1)?.type).toBe("clear");
  });

  it("says so in one line when nothing matches, with Clear filters under it", () => {
    const items = featItems({ ...base, show: "earned", kind: "gold" });
    expect(items.map((item) => item.type)).toEqual(["empty", "clear"]);
  });

  it("folds the Nightmare section into one closed row until a Nightmare win, the player opens it, or a filter asks for it", () => {
    expect(types({ nightmareWon: false })).toContain("closed");
    const closed = featItems({ ...base, nightmareWon: false });
    expect(closed.some((item) => item.type === "head" && item.tier === "nightmare")).toBe(false);
    expect(featItems({ ...base, nightmareWon: false, nightmareOpen: true }).some((item) => item.type === "head" && item.tier === "nightmare")).toBe(true);
    expect(featItems({ ...base, nightmareWon: false, kind: "nightmare" }).some((item) => item.type === "head" && item.tier === "nightmare")).toBe(true);
    expect(types({ nightmareWon: false, show: "earned" })).not.toContain("closed");
  });

  it("keeps only the feats that match a query, in their sections, with no Latest, every row shown and the Nightmare section open", () => {
    const items = featItems({ ...base, earnedOrder: ["onward"], nightmareWon: false, query: "slayer" });
    const rows = items.filter((item) => item.type === "row").map((item) => (item.type === "row" ? item.featId : ""));
    expect(rows.length).toBeGreaterThan(3);
    expect(rows.every((id) => FEATS.find((feat) => feat.id === id)?.name.toLowerCase().includes("slayer") || FEATS.find((feat) => feat.id === id)?.description.toLowerCase().includes("slayer"))).toBe(true);
    expect(items.some((item) => item.type === "latest" || item.type === "none" || item.type === "more" || item.type === "closed" || item.type === "clear")).toBe(false);
    expect(items.filter((item) => item.type === "head").length).toBeLessThan(TIERS.length);
    expect(shownCount(items)).toBe(rows.length);
  });

  it("works with the filters: Show and Kind still apply to what the query finds, and the head keeps its tier's earned count", () => {
    const stone = ofTier("stone")[0];
    const items = featItems({ ...base, earnedOrder: [stone?.id ?? ""], show: "earned", query: stone?.name ?? "" });
    expect(items.map((item) => item.type)).toEqual(["head", "shelf", "clear"]);
    expect(items[0]).toMatchObject({ type: "head", tier: "stone", earned: 1 });
    expect(featItems({ ...base, kind: "gold", query: stone?.name ?? "" }).map((item) => item.type)).toEqual(["empty", "clear"]);
  });

  it("says so in one line, with no Clear filters, when a query finds nothing and no filter is set", () => {
    expect(types({ query: "zzzz" })).toEqual(["empty"]);
    expect(shownCount(featItems({ ...base, query: "zzzz" }))).toBe(0);
  });
});
