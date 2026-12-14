import { describe, expect, it } from "vitest";

import type { CardInstance } from "../../rules/core/state.ts";
import type { ZoneEntry } from "../store/selectors.ts";
import { frameBox, PORTRAIT_FACTOR, unitOf, UNIT_MAX, type AvatarOf } from "./avatar-rows.ts";
import { crowdedAvatarOf, crowdedTable } from "./crowded-table.ts";
import { tableLayout, type LayoutViews } from "./layout.ts";
import { MIN_TARGET } from "./slots.ts";
import { touch } from "../../ui/ui-scale.ts";

// Rules: none of the rules engine's; the Portrait size setting's factor on the Avatars look's starting unit (docs/design-system-table.md, Avatars).
// The steps of a crowded row come after the factor, so a crowded table takes Large down to what fits and Small never goes under the tap floor.

const card = (id: string): CardInstance => ({ id, code: `c${id}`, zone: "play", exhausted: false, damage: 0, progress: 0, resources: 0, host: null, attachments: [], committed: false, shadowId: null, face: "up", controller: 0, enteredPlay: 0 });
const entry = (id: string): ZoneEntry => ({ card: card(id), attached: [], paired: [], fight: null });
const of: AvatarOf = (c) => (/^h/.test(c.id) ? { kind: "hero", stats: 3 } : /^a/.test(c.id) ? { kind: "ally", stats: 3 } : null);
const crowd = (allies: number): readonly ZoneEntry[] => [...["h1", "h2", "h3"], ...Array.from({ length: allies }, (_, at) => `a${at}`)].map((id) => entry(id));

function playOnly(play: readonly ZoneEntry[]): { views: LayoutViews; piles: ReturnType<typeof crowdedTable>["piles"] } {
  const { views, piles } = crowdedTable();
  return { views: { ...views, staging: { ...views.staging, entries: [] }, engaged: { ...views.engaged, entries: [] }, play: { ...views.play, entries: play } }, piles };
}

const SIZES = ["small", "medium", "large"] as const;
const FLOOR = touch(1, MIN_TARGET);

function framesAt(width: number, height: number, allies: number) {
  return SIZES.map((size) => {
    const { views, piles } = playOnly(crowd(allies));
    const layout = tableLayout(width, height, views, piles, { avatars: of, portraitFactor: PORTRAIT_FACTOR[size] });
    const play = layout.slots.filter((slot) => slot.zone === "play" && slot.kind === "card");
    return { size, layout, play, ally: play.find((slot) => slot.frame === "ally")?.w ?? 0, hero: play.find((slot) => slot.frame === "hero")?.w ?? 0 };
  });
}

describe("Portrait size", () => {
  it("multiplies the starting unit: Small 0.85, Medium 1, Large 1.2, and Medium is what the layout has always taken", () => {
    expect(PORTRAIT_FACTOR).toEqual({ small: 0.85, medium: 1, large: 1.2 });
    expect(unitOf(300, 1)).toBe(UNIT_MAX);
    expect(unitOf(300, 1, 1)).toBe(UNIT_MAX);
    expect(unitOf(300, 1, 0.85)).toBe(Math.round(UNIT_MAX * 0.85));
    expect(unitOf(300, 1, 1.2)).toBe(Math.round(UNIT_MAX * 1.2));
    expect(unitOf(55, 1, 1.2)).toBe(66);
  });

  it("makes the frames Small < Medium < Large on a roomy canvas, by the factors", () => {
    const [small, medium, large] = framesAt(1600, 1000, 3);
    expect(small?.ally).toBeLessThan(medium?.ally ?? 0);
    expect(medium?.ally).toBeLessThan(large?.ally ?? 0);
    const base = unitOf(medium?.layout.card.w ?? 0, 1);
    for (const each of [small, medium, large]) {
      expect(each?.ally).toBe(frameBox("ally", unitOf(each?.layout.card.w ?? 0, 1, PORTRAIT_FACTOR[each?.size ?? "medium"])).w);
      expect(each?.layout.folds).toEqual([]);
    }
    expect(large?.ally).toBe(frameBox("ally", Math.round(base * 1.2)).w);
    expect(small?.hero).toBe(frameBox("hero", Math.round(base * 0.85)).w);
  });

  it("leaves a layout with no factor as Medium's", () => {
    const { views, piles } = playOnly(crowd(3));
    const plain = tableLayout(1600, 1000, views, piles, { avatars: of });
    const medium = tableLayout(1600, 1000, views, piles, { avatars: of, portraitFactor: 1 });
    expect(medium.slots).toEqual(plain.slots);
  });

  it("takes Large down on the crowded phone (3 heroes and 12 allies at 844 by 390) to what fits: no fold, the tap floor kept", () => {
    const [small, medium, large] = framesAt(844, 390, 12);
    for (const each of [small, medium, large]) {
      expect(each?.layout.folds).toEqual([]);
      expect(each?.play).toHaveLength(15);
      for (const slot of each?.play ?? []) expect(slot.w).toBeGreaterThanOrEqual(FLOOR);
    }
    expect(medium?.ally).toBe(57);
    expect(large?.ally).toBeGreaterThanOrEqual(medium?.ally ?? 0);
    expect(small?.ally).toBeLessThanOrEqual(medium?.ally ?? 0);
  });

  // Every framed piece keeps the order Large >= Medium >= Small, on tables of each size and each crowd.
  const CANVASES = [[844, 390], [591, 338], [457, 375], [1600, 1000]] as const;
  const widths = (layout: ReturnType<typeof tableLayout>) => new Map(layout.slots.filter((slot) => slot.frame != null && slot.kind === "card").map((slot) => [`${slot.zone}:${slot.id}`, slot.w]));

  for (const [width, height] of CANVASES) {
    for (const [name, build, avatars] of [
      ["3 heroes and 12 allies", () => playOnly(crowd(12)), of],
      ["3 heroes and 3 allies", () => playOnly(crowd(3)), of],
      ["the crowded table", () => crowdedTable(), crowdedAvatarOf],
    ] as const) {
      it(`keeps Small <= Medium <= Large for every piece: ${name} at ${width} by ${height}`, () => {
        const { views, piles } = build();
        const [small, medium, large] = SIZES.map((size) => widths(tableLayout(width, height, views, piles, { avatars, portraitFactor: PORTRAIT_FACTOR[size] })));
        expect(medium?.size).toBeGreaterThan(0);
        expect(small?.size).toBe(medium?.size);
        expect(large?.size).toBe(medium?.size);
        for (const [key, w] of medium ?? []) {
          expect(large?.get(key) ?? 0, key).toBeGreaterThanOrEqual(w);
          expect(small?.get(key) ?? 0, key).toBeLessThanOrEqual(w);
        }
      });
    }
  }

  it("keeps the tap floor for Small and Large on the crowded table of staging, engagement and play", () => {
    for (const size of ["small", "large"] as const) {
      const { views, piles } = crowdedTable();
      const layout = tableLayout(844, 390, views, piles, { avatars: crowdedAvatarOf, portraitFactor: PORTRAIT_FACTOR[size] });
      for (const slot of layout.slots) if (slot.frame != null && slot.kind === "card") expect(slot.w).toBeGreaterThanOrEqual(FLOOR);
    }
  });
});
