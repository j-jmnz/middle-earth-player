// The geometry of the table that shows both players (docs/design-system-table.md, Both players): Player 1 left and Player 2 right whoever is asked, both halves at one card size with their rows level, and
// every card inside its own half, at each window that holds them.
import { describe, expect, it } from "vitest";

import type { CardInstance } from "../../rules/core/state.ts";
import { touch, UI_SCALES } from "../../ui/ui-scale.ts";
import { PILES, TABLE_ZONES, type PileView, type ZoneEntry, type ZoneId, type ZoneView } from "../store/selectors.ts";
import { halfCard, halfDials, halvesDock, halvesFrame, halvesLayout, sharedCard, type HalfViews } from "./halves.ts";
import { holdsHalves } from "../../ui/size-class.ts";
import { shownBounds, slotBounds } from "./hits.ts";
import type { CardSlot, FoldPlace, LayoutViews, PileViews, Rect } from "./layout.ts";
import { unitOf, type AvatarOf } from "./avatar-rows.ts";
import { placeRow } from "./row-place.ts";
import { metricsOf } from "./table-metrics.ts";
import { deepestUnder, MIN_TARGET } from "./slots.ts";

const card = (id: string, zone: CardInstance["zone"], extra: Partial<CardInstance> = {}): CardInstance => ({
  id, code: `c${id}`, zone, exhausted: false, damage: 0, progress: 0, resources: 0, host: null, attachments: [], committed: false, shadowId: null, face: "up", controller: 0, enteredPlay: 0, ...extra,
});
const entry = (c: CardInstance, extra: Partial<ZoneEntry> = {}): ZoneEntry => ({ card: c, attached: [], paired: [], fight: null, ...extra });
const ids = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => `${prefix}${i}`);

type Count = { engaged?: number; play?: number; hand?: number; staging?: number };

function half(seat: number, { engaged = 2, play = 5, hand = 5, staging = 3 }: Count = {}, second = false): HalfViews {
  const p = `s${seat}`;
  const zones: Record<ZoneId, readonly ZoneEntry[]> = {
    questStage: [entry(card("q", "questStage"))],
    staging: ids("st", staging).map((id) => entry(card(id, "staging"))),
    activeLocation: [entry(card("l", "activeLocation"))],
    secondActiveLocation: second ? [entry(card("l2", "activeLocation"))] : [],
    engaged: ids(`${p}e`, engaged).map((id) => entry(card(id, "engaged"))),
    play: ids(`${p}p`, play).map((id, i) => entry(card(id, "play", { exhausted: i === 1 }), i === 2 ? { attached: [card(`a${id}`, "play")] } : {})),
    hand: ids(`${p}h`, hand).map((id) => entry(card(id, "hand"))),
  };
  const views = Object.fromEntries(TABLE_ZONES.map((zone) => [zone, { zone, seat, entries: zones[zone] } satisfies ZoneView])) as unknown as LayoutViews;
  const piles = Object.fromEntries(PILES.map((pile) => [pile, { pile, seat, ids: ["x"], top: null } satisfies PileView])) as unknown as PileViews;
  return { seat, views, piles };
}

// Windows in points with the scale the table draws them at (web/fit-frame.tsx): the canvas is the window less the top bar.
const WINDOWS = [
  { name: "1000 x 640", w: 1000, h: 640, s: 1 },
  { name: "1024 x 768", w: 1024, h: 768, s: 1 },
  { name: "1280 x 720", w: 1280, h: 720, s: 1 },
  { name: "1366 x 1024", w: 1366, h: 1024, s: 1 },
  { name: "1300 x 832 at Extra large", w: 1300, h: 832, s: UI_SCALES.xlarge },
  { name: "1920 x 1080 fitted", w: 1920, h: 1080, s: 1.5 },
];
const canvasOf = (window: { w: number; h: number; s: number }) => ({ width: window.w, height: window.h - 60 * window.s, options: { dock: halvesDock(window.w, window.s), scale: window.s } });
const inside = (outer: Rect, at: Rect, slack = 0.5) => at.x >= outer.x - slack && at.x + at.w <= outer.x + outer.w + slack;
const place = ({ seat: _seat, other: _other, ...slot }: CardSlot) => slot;

describe("the table that shows both players", () => {
  it("needs a window of 1000 by 640 points at Medium, and more at a larger UI scale", () => {
    expect(holdsHalves(1000, 640, 1)).toBe(true);
    expect(holdsHalves(999, 640, 1)).toBe(false);
    expect(holdsHalves(1000, 639, 1)).toBe(false);
    expect(holdsHalves(1280, 720, UI_SCALES.xlarge)).toBe(false);
    // A phone on its side never holds them.
    expect(holdsHalves(932, 430, UI_SCALES.small)).toBe(false);
  });

  it.each(WINDOWS)("draws cards of about 60 pt or wider in the halves at $name", ({ w, h, s }) => {
    const { width, height } = canvasOf({ w, h, s });
    expect(halfCard(halvesFrame(width, height, s).halves[0], s).w / s).toBeGreaterThanOrEqual(60);
  });

  it.each(WINDOWS)("keeps Player 1 left and Player 2 right, and moves nothing when the other player is asked, at $name", (window) => {
    const { width, height, options } = canvasOf(window);
    const [first, second] = [0, 1].map((acting) => halvesLayout(width, height, [half(0), half(1, { engaged: 1, play: 8, hand: 2 })], acting, options));
    expect(first?.halves?.map((one) => one.seat)).toEqual([0, 1]);
    expect(first?.halves?.[0]?.box.x).toBeLessThan(first?.halves?.[1]?.box.x ?? 0);
    expect(second?.slots.map(place)).toEqual(first?.slots.map(place));
    // Only the marks change: which half is the asked one's, and whose zones and piles the table's own are.
    expect(first?.slots.filter((slot) => slot.other).every((slot) => slot.seat === 1)).toBe(true);
    expect(second?.slots.filter((slot) => slot.other).every((slot) => slot.seat === 0)).toBe(true);
    expect(second?.zones.hand).toEqual(first?.halves?.[1]?.zones.hand);
    expect(second?.piles.deck).toEqual(first?.halves?.[1]?.piles.deck);
  });

  // The gap between two cards of a row is 6 pt at Medium: the location must not read as the first card of staging.
  it.each(WINDOWS)("sets the active location apart from staging at $name, with room for three cards there", (window) => {
    const { width, height, options } = canvasOf(window);
    const layout = halvesLayout(width, height, [half(0), half(1)], 0, options);
    const { activeLocation, staging } = layout.zones;
    expect(staging.x - (activeLocation.x + activeLocation.w)).toBeGreaterThanOrEqual(2 * 6 * window.s);
    const [top] = layout.slots.filter((slot) => slot.zone === "activeLocation" && slot.kind === "card");
    expect(staging.w).toBeGreaterThanOrEqual(3 * (top?.w ?? 0) + 2 * 6 * window.s);
  });

  // The plain break is one gutter: the wider one must cost the row no card and no size.
  it.each(WINDOWS)("folds and sizes staging as a break of one gutter would at $name, in both looks", (window) => {
    const { width, height, options } = canvasOf(window);
    const m = metricsOf(window.s);
    const avatars: AvatarOf = (one) => (one.zone === "questStage" ? null : { kind: "location", stats: 2 });
    for (const look of [null, avatars]) {
      for (const second of [false, true]) {
        for (let staging = 1; staging <= 10; staging += 1) {
          const layout = halvesLayout(width, height, [half(0, { staging }, second), half(1, { staging }, second)], 0, { ...options, ...(look ? { avatars: look } : {}) });
          const { activeLocation, secondActiveLocation, staging: area } = layout.zones;
          const last = second ? secondActiveLocation : activeLocation;
          const from = last.x + last.w + m.gutter;
          const entries = half(0, { staging }).views.staging.entries;
          const top = sharedCard(width - options.dock, window.s, 2, deepestUnder(entries));
          const out: CardSlot[] = [];
          const folds: FoldPlace[] = [];
          const spec = look ? { of: look, unit: unitOf(top.w, window.s, undefined), card: top, rowH: area.h, s: window.s } : null;
          placeRow(entries, "staging", { ...area, x: from, w: area.x + area.w - from }, top, out, m, { keep: undefined, pile: layout.piles.encounterDeck, folds, target: touch(window.s, MIN_TARGET), stacks: false }, null, spec);
          const widths = (slots: readonly CardSlot[]) => slots.filter((slot) => slot.zone === "staging" && slot.kind === "card").map((slot) => [slot.id, slot.w]);
          const at = `${look ? "Avatars" : "Cards"}, ${second ? 2 : 1} active, ${staging} in staging`;
          expect(layout.folds?.find((fold) => fold.zone === "staging")?.cards.length ?? 0, at).toBe(folds[0]?.cards.length ?? 0);
          expect(widths(layout.slots), at).toEqual(widths(out));
        }
      }
    }
  });

  it.each(WINDOWS)("keeps every card inside its own half and under the shared row at $name", (window) => {
    const { width, height, options } = canvasOf(window);
    const layout = halvesLayout(width, height, [half(0, { engaged: 3, play: 9, hand: 8 }), half(1, { engaged: 1, play: 4, hand: 3 })], 0, options);
    for (const slot of layout.slots) {
      const box = layout.halves?.find((one) => one.seat === slot.seat)?.box;
      const at = slotBounds(slot);
      if (box) {
        expect(inside(box, at), slot.id).toBe(true);
        expect(at.y, slot.id).toBeGreaterThanOrEqual(box.y);
      } else {
        expect(at.x + at.w, slot.id).toBeLessThanOrEqual(width - options.dock);
        expect(at.y + at.h, slot.id).toBeLessThanOrEqual((layout.halves?.[0]?.box.y ?? 0) + 0.5);
      }
    }
  });

  it.each(WINDOWS)("holds the rows of the two halves level, clear of one another, and the piles clear of the hand, at $name", (window) => {
    const { width, height, options } = canvasOf(window);
    const layout = halvesLayout(width, height, [half(0, { engaged: 0, play: 2 }), half(1, { engaged: 3, play: 9 })], 1, options);
    const [left, right] = layout.halves ?? [];
    for (const zone of ["engaged", "play", "hand"] as const) expect([left?.zones[zone].y, left?.zones[zone].h]).toEqual([right?.zones[zone].y, right?.zones[zone].h]);
    if (!left) throw new Error("no halves");
    const { engaged, play, hand } = left.zones;
    expect(engaged.y + engaged.h).toBeLessThanOrEqual(play.y);
    expect(play.y + play.h).toBeLessThanOrEqual(hand.y);
    expect(left.piles.deck.y).toBeGreaterThanOrEqual(left.dial.y + left.dial.h);
    expect(left.piles.deck.y + left.piles.deck.h).toBeLessThan(left.piles.discard.y);
    expect(left.piles.discard.y + left.piles.discard.h).toBeLessThanOrEqual(hand.y);
    // The hand's strip is a target.
    expect(height - hand.y).toBeGreaterThanOrEqual(MIN_TARGET);
  });

  it.each(WINDOWS)("lays a play area of eight characters, half of them exhausted, in rows that do not cover one another, at $name", (window) => {
    const { width, height, options } = canvasOf(window);
    const full = half(1, { play: 8 });
    const entries = full.views.play.entries.map((one, at) => ({ ...one, attached: [], card: { ...one.card, exhausted: at % 2 === 0 } }));
    const layout = halvesLayout(width, height, [half(0), { ...full, views: { ...full.views, play: { ...full.views.play, entries } } }], 0, options);
    const rows = layout.slots.filter((slot) => slot.seat === 1 && slot.zone === "play" && slot.kind === "card");
    expect(rows).toHaveLength(8);
    expect(rows.filter((slot) => slot.coveredFrom != null)).toEqual([]);
  });

  it.each(WINDOWS)("stands each dial in the top left corner of its half, beside the cards and over the piles, at $name", (window) => {
    const { width, height, options } = canvasOf(window);
    const layout = halvesLayout(width, height, [half(0, { engaged: 5, play: 9 }), half(1)], 0, options);
    halfDials(width, height, options.scale).forEach((dial, at) => {
      const place = layout.halves?.[at] as NonNullable<typeof layout.halves>[number];
      expect(dial.x).toBeGreaterThanOrEqual(place.box.x);
      expect(dial.x + dial.w).toBeLessThanOrEqual(place.zones.engaged.x);
      expect(dial.y + dial.h).toBeLessThanOrEqual(place.piles.deck.y);
    });
  });

  it("gives the shared row to the shared cards: the second active location, the second decks and the victory display fit beside staging", () => {
    for (const window of WINDOWS) {
      const { width, height, options } = canvasOf(window);
      const whole = half(0, { staging: 5 }, true);
      const pile = (id: PileView["pile"]): PileView => ({ pile: id, seat: 0, ids: ["x"], top: null });
      const one = { ...whole, piles: { ...whole.piles, corsairDeck: pile("corsairDeck"), corsairDiscard: pile("corsairDiscard"), victory: pile("victory") } };
      const layout = halvesLayout(width, height, [one, half(1)], 0, options);
      const shared = layout.slots.filter((slot) => slot.seat == null && slot.kind === "pile").map(shownBounds);
      for (const [at, box] of shared.entries()) for (const next of shared.slice(at + 1)) expect(box.x + box.w <= next.x + 0.5 || next.x + next.w <= box.x + 0.5, window.name).toBe(true);
      expect(Math.max(...shared.map((box) => box.x + box.w)), window.name).toBeLessThanOrEqual(width - options.dock);
    }
  });

  it("stands a character that fights the other player's enemy beside that enemy, and in no other place", () => {
    const [mine, theirs] = [half(0), half(1)];
    const fighter = theirs.views.play.entries[0]?.card as CardInstance;
    const engaged = mine.views.engaged.entries.map((one, at) => (at === 0 ? { ...one, paired: [fighter], fight: "defense" as const } : one));
    const declared = halvesLayout(1280, 660, [{ ...mine, views: { ...mine.views, engaged: { ...mine.views.engaged, entries: engaged } } }, theirs], 0, { dock: 316 });
    // The same fight picked and not confirmed yet.
    const picked = halvesLayout(1280, 660, [mine, theirs], 0, { dock: 316, preview: { enemyId: "s0e0", ids: [fighter.id], kind: "defense" } });
    for (const layout of [declared, picked]) {
      const at = layout.slots.filter((slot) => slot.id === fighter.id);
      expect(at.map((slot) => [slot.zone, slot.seat])).toEqual([["engaged", 0]]);
    }
    expect(picked.marks.map((mark) => mark.preview)).toEqual([true]);
  });

  it("names each player's own piles by seat, so a pile keeps its id when the other player is asked", () => {
    const own = halvesLayout(1280, 660, [half(0), half(1)], 1, { dock: 316 }).slots.filter((slot) => slot.kind === "pile").map((slot) => slot.id);
    expect(own).toEqual(["pile:encounterDeck", "pile:encounterDiscard", "pile:deck@0", "pile:discard@0", "pile:deck@1", "pile:discard@1"]);
  });
});
