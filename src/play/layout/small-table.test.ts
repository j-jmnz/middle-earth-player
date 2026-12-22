// The table on the smallest phones (docs/design-system-table.md, Small phones), at the canvases the table view leaves at 568 x 320 and 667 x 375 at Small.
import { describe, expect, it } from "vitest";

import type { CardInstance } from "../../rules/core/state.ts";
import { PILES, TABLE_ZONES, type PileView, type ZoneEntry, type ZoneId } from "../store/selectors.ts";
import { crowdedTable } from "./crowded-table.ts";
import { shownBounds, slotBounds } from "./hits.ts";
import { tableLayout, type CardSlot, type LayoutViews, type PileViews } from "./layout.ts";
import { STAT_BAND_MIN, statBandHeight } from "./small-table.ts";

const SCALE = 0.875;
const CANVASES = [
  { width: 409, height: 274 },
  { width: 480, height: 329 },
];

const card = (id: string, zone: CardInstance["zone"], extra: Partial<CardInstance> = {}): CardInstance => ({
  id, code: `c${id}`, zone, exhausted: false, damage: 0, progress: 0, resources: 0, host: null, attachments: [], committed: false, shadowId: null, face: "up", controller: 0, enteredPlay: 0, ...extra,
});
const entries = (zone: CardInstance["zone"], prefix: string, count: number): ZoneEntry[] =>
  Array.from({ length: count }, (_, i) => ({ card: card(`${prefix}${i}`, zone), attached: [], paired: [], fight: null }));

function table(counts: { play: number; engaged?: number }, second = false): { views: LayoutViews; piles: PileViews } {
  const zones: Record<ZoneId, readonly ZoneEntry[]> = {
    questStage: entries("questStage", "q", 1),
    staging: entries("staging", "s", 3),
    activeLocation: entries("activeLocation", "l", 1),
    secondActiveLocation: [],
    engaged: entries("engaged", "e", counts.engaged ?? 1),
    play: entries("play", "p", counts.play),
    hand: entries("hand", "h", 6),
  };
  const views = Object.fromEntries(TABLE_ZONES.map((zone) => [zone, { zone, seat: 0, entries: zones[zone] }])) as unknown as LayoutViews;
  const shown = [...PILES, ...(second ? (["corsairDeck", "corsairDiscard"] as const) : [])];
  const piles = Object.fromEntries(shown.map((pile) => [pile, { pile, seat: 0, ids: ["x"], top: null } satisfies PileView])) as unknown as PileViews;
  return { views, piles };
}
const banded = new Set(["p", "e", "s", "l"].flatMap((prefix) => Array.from({ length: 9 }, (_, i) => `${prefix}${i}`)));
const small = { scale: SCALE, small: { banded } };
const inZone = (slots: readonly CardSlot[], zone: string) => slots.filter((slot) => slot.kind === "card" && slot.zone === zone);

describe("a small phone's table", () => {
  it.each(CANVASES)("stands eight characters side by side, a card and more apart, at $width x $height", ({ width, height }) => {
    const { views, piles } = table({ play: 8 });
    const xs = inZone(tableLayout(width, height, views, piles, small).slots, "play").map((slot) => slot.x).sort((a, b) => a - b);
    expect(xs).toHaveLength(8);
    const steps = xs.slice(1).map((x, i) => x - (xs[i] ?? 0));
    expect(Math.min(...steps)).toBeGreaterThanOrEqual(44);
  });

  it.each(CANVASES)("keeps every slot on the canvas and the seat's piles in the engagement row at $width x $height", ({ width, height }) => {
    for (const second of [false, true]) {
      const { views, piles } = table({ play: 5, engaged: 2 }, second);
      const layout = tableLayout(width, height, views, piles, small);
      for (const slot of layout.slots.filter((one) => one.zone !== "hand")) {
        const box = slotBounds(slot);
        expect(box.x, slot.id).toBeGreaterThanOrEqual(0);
        expect(box.x + box.w, slot.id).toBeLessThanOrEqual(width);
        expect(box.y, slot.id).toBeGreaterThanOrEqual(0);
      }
      const { deck, discard } = layout.piles;
      const { engaged } = layout.zones;
      expect(deck.y).toBeGreaterThanOrEqual(engaged.y);
      expect(deck.y + deck.h).toBeLessThanOrEqual(engaged.y + engaged.h);
      expect(discard.x).toBeGreaterThanOrEqual(deck.x + deck.w);
      for (const slot of inZone(layout.slots, "engaged")) expect(slotBounds(slot).x + slotBounds(slot).w).toBeLessThanOrEqual(deck.x);
    }
  });

  it("gives a band to the faceup cards of the rows alone, and leaves it out of the part of a card a mark may stand on", () => {
    const { views, piles } = table({ play: 5 });
    const { slots } = tableLayout(409, 274, views, piles, small);
    expect(statBandHeight(SCALE)).toBe(STAT_BAND_MIN);
    for (const slot of [...inZone(slots, "play"), ...inZone(slots, "staging"), ...inZone(slots, "engaged")]) {
      expect(slot.statBand, slot.id).toBe(STAT_BAND_MIN);
      expect(shownBounds(slot).h).toBeLessThanOrEqual(slotBounds(slot).h - STAT_BAND_MIN + 0.001);
    }
    expect(slots.filter((slot) => slot.statBand != null && !["play", "staging", "engaged"].includes(slot.zone))).toEqual([]);
    expect(tableLayout(409, 274, views, piles, { scale: SCALE, small: { banded: new Set() } }).slots.some((slot) => slot.statBand != null)).toBe(false);
  });

  it("draws the seat's and the encounter piles bare, and keeps a second deck's word", () => {
    const { views, piles } = table({ play: 3 }, true);
    const { slots } = tableLayout(409, 274, views, piles, small);
    const bare = (id: string) => {
      const slot = slots.find((one) => one.kind === "pile" && one.zone === id);
      expect(slot, id).toBeDefined();
      return slot?.bare ?? false;
    };
    expect([bare("deck"), bare("discard"), bare("encounterDeck"), bare("corsairDiscard")]).toEqual([true, true, true, true]);
    expect(bare("corsairDeck")).toBe(false);
  });

  it("changes nothing on any other window", () => {
    const { views, piles } = crowdedTable();
    const other = { scale: SCALE };
    expect(tableLayout(591, 338, views, piles, { ...other, small: null })).toEqual(tableLayout(591, 338, views, piles, other));
    expect(tableLayout(591, 338, views, piles, other).slots.some((slot) => slot.bare || slot.statBand != null)).toBe(false);
  });
});
