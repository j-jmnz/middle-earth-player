import { describe, expect, it } from "vitest";

import { crowdedTable } from "./crowded-table.ts";
import { tableLayout, type LayoutViews } from "./layout.ts";
import type { ZoneEntry } from "../store/selectors.ts";

// Rules: none of the rules engine's; the layout's report that a Full cards table is crowded, which the notice that suggests Portraits reads (docs/design-system-table.md, Avatars).
// Crowded is a row folded into a "+n More" stack, or the play area at the smallest cards it allows; a little overlap alone is not.

function only(zones: Partial<Record<"staging" | "engaged" | "play", readonly ZoneEntry[]>>): { views: LayoutViews; piles: ReturnType<typeof crowdedTable>["piles"] } {
  const { views, piles } = crowdedTable();
  const keep = (zone: "staging" | "engaged" | "play") => ({ ...views[zone], entries: zones[zone] ?? [] });
  return { views: { ...views, staging: keep("staging"), engaged: keep("engaged"), play: keep("play") }, piles };
}

const playOf = (views: LayoutViews, count: number): ZoneEntry[] =>
  Array.from({ length: count }, (_, at) => ({ ...(views.play.entries[0] as ZoneEntry), card: { ...(views.play.entries[0] as ZoneEntry).card, id: `x${at}` } }));

describe("the crowded flag of a Full cards table", () => {
  it("is set when a row folds into a More stack", () => {
    const { views, piles } = crowdedTable();
    const layout = tableLayout(457, 375, views, piles);
    expect(layout.folds?.length).toBeGreaterThan(0);
    expect(layout.crowded).toBe(true);
  });

  it("is set when the play area takes the smallest cards it allows", () => {
    const { views, piles } = crowdedTable();
    const layout = tableLayout(844, 390, only({ play: playOf(views, 14) }).views, piles);
    const plays = layout.slots.filter((slot) => slot.zone === "play" && slot.kind === "card");
    expect(plays).toHaveLength(14);
    expect(layout.folds ?? []).toEqual([]);
    expect(Math.min(...plays.map((slot) => slot.w))).toBeLessThan(layout.card.w);
    expect(layout.crowded).toBe(true);
  });

  it("is not set when the play area shrinks its cards but stays above the smallest size", () => {
    const { views, piles } = crowdedTable();
    const layout = tableLayout(760, 700, only({ play: playOf(views, 14) }).views, piles);
    const plays = layout.slots.filter((slot) => slot.zone === "play" && slot.kind === "card");
    expect(plays[0]?.w).toBeLessThan(layout.card.w);
    expect(layout.crowded).toBeUndefined();
  });

  it("is not set on a table whose rows keep their cards", () => {
    const { views, piles } = crowdedTable();
    const { views: v } = only({ staging: views.staging.entries.slice(0, 3), engaged: views.engaged.entries.slice(0, 2), play: views.play.entries.slice(0, 4) });
    const layout = tableLayout(844, 390, v, piles);
    expect(layout.folds ?? []).toEqual([]);
    expect(layout.crowded).toBeUndefined();
  });

  it("is not set for a slight squeeze alone: nine cards in play at 844 by 390 keep the table's card", () => {
    const { views, piles } = crowdedTable();
    const { views: v } = only({ play: views.play.entries });
    const layout = tableLayout(844, 390, v, piles);
    const plays = layout.slots.filter((slot) => slot.zone === "play" && slot.kind === "card");
    expect(plays.every((slot) => slot.w === plays[0]?.w)).toBe(true);
    expect(layout.crowded).toBeUndefined();
  });

  it("is never set in the Portraits look, which has its own steps", () => {
    const { views, piles } = crowdedTable();
    const layout = tableLayout(591, 338, views, piles, { avatars: () => ({ kind: "ally", stats: 3 }) });
    expect(layout.crowded).toBeUndefined();
  });
});
