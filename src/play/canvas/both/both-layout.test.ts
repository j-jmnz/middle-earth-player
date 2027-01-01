// What the canvas reads of the table that shows both players (both-layout.ts).
import { describe, expect, it } from "vitest";

import { bothLayout, engagedZones, fullStagingTag, halfTally, locationTagRect } from "./both-layout.ts";
import { halvesLocationTag } from "../../words/scenarios/area.ts";
import { handSlots, pick, spreadLayout } from "../hand-scrub.ts";
import { anchorSpread } from "../web/hand-anchor.ts";
import { motionsBetween } from "../../motion/motion.ts";
import type { HalfViews } from "../../layout/halves.ts";
import type { LayoutViews, PileViews } from "../../layout/layout.ts";
import type { CardInstance, ScenarioState } from "../../../rules/core/state.ts";
import { pileOfSeat, seatPile } from "../../store/pile-ids.ts";
import { PILES, TABLE_ZONES } from "../../store/selectors.ts";

const half = (seat: number): HalfViews => ({
  seat,
  views: Object.fromEntries(TABLE_ZONES.map((zone) => [zone, { zone, seat, entries: [] }])) as unknown as LayoutViews,
  piles: Object.fromEntries(PILES.map((pile) => [pile, { pile, seat, ids: ["x"], top: null }])) as unknown as PileViews,
});

const ids = (seat: number, zone: string, count: number) => Array.from({ length: count }, (_, at) => `${zone}${seat}-${at}`);

function withCards(seat: number, zone: "hand" | "play", count: number): HalfViews {
  const one = half(seat);
  const cards = ids(seat, zone, count).map((id): CardInstance => ({ id, code: id, zone, exhausted: false, damage: 0, progress: 0, resources: 0, host: null, attachments: [], committed: false, shadowId: null, face: "up", controller: seat, enteredPlay: 0 }));
  return { ...one, views: { ...one.views, [zone]: { zone, seat, entries: cards.map((card) => ({ card, attached: [], paired: [], fight: null })) } } };
}

describe("both players on the canvas", () => {
  it("stands Player 1 left whoever is asked, and marks the one asked", () => {
    for (const [asked, other] of [[0, 1], [1, 0]] as const) {
      const layout = bothLayout(1280, 660, half(asked), half(other), { dock: 316 });
      expect(layout.halves?.map((one) => [one.seat, one.acting])).toEqual([[0, asked === 0], [1, asked === 1]]);
      expect(engagedZones(layout)).toEqual(layout.halves?.map((one) => one.zones.engaged));
    }
  });

  it("says which card of the shared row is the active location, under the cards that peek out below it", () => {
    const one = half(0);
    const card = (id: string, zone: CardInstance["zone"]): CardInstance => ({ id, code: id, zone, exhausted: false, damage: 0, progress: 0, resources: 0, host: null, attachments: [], committed: false, shadowId: null, face: "up", controller: 0, enteredPlay: 0 });
    const location = { zone: "activeLocation" as const, seat: 0, entries: [{ card: card("l", "activeLocation"), attached: [card("a", "attached")], paired: [], fight: null }] };
    const layout = bothLayout(1180, 760, { ...one, views: { ...one.views, activeLocation: location } }, half(1), { dock: 316 });
    const rect = locationTagRect(layout, "activeLocation");
    const slots = layout.slots.filter((slot) => slot.zone === "activeLocation");
    expect(slots).toHaveLength(2);
    expect(rect.y + rect.h).toBe(Math.max(...slots.map((slot) => slot.y + slot.h)));
    expect(rect.y + rect.h).toBeGreaterThan(layout.zones.activeLocation.y + layout.zones.activeLocation.h);

    const game = { mirror: undefined, seatCount: 2 } as unknown as ScenarioState;
    expect(halvesLocationTag(game, "activeLocation", false)).toBe("Active location");
    expect(halvesLocationTag(game, "secondActiveLocation", true)).toBe("Active");
    expect(halvesLocationTag({ ...game, mirror: {} } as unknown as ScenarioState, "secondActiveLocation", true)).toBe("P2 active");
  });

  it("draws the staging tag at full size only where the break holds it", () => {
    const layout = bothLayout(1366, 964, half(0), half(1), { dock: 316 });
    expect(fullStagingTag(layout, 1)).toBe(true);
    const { activeLocation, staging } = layout.zones;
    const plain = { ...layout, zones: { ...layout.zones, staging: { ...staging, x: activeLocation.x + activeLocation.w + 8 } } };
    expect(fullStagingTag(plain, 1)).toBe(false);
  });

  it("puts a half's Sphere totals over its deck, inside the column of the dial", () => {
    const layout = bothLayout(1440, 840, half(0), half(1), { dock: 316 });
    for (const one of layout.halves ?? []) {
      const box = halfTally(one, 1, false);
      if (!box) throw new Error("no room for the totals");
      expect(box.x).toBeGreaterThanOrEqual(one.dial.x);
      expect(box.y + box.h).toBeLessThanOrEqual(one.piles.deck.y);
    }
  });

  it("raises the asked player's hand over the half it lies in, so a hold picks the card under the finger", () => {
    for (const [w, h] of [[1024, 700], [1180, 760], [1366, 960]] as const) {
      for (const count of [1, 3, 6]) {
        for (const [asked, other] of [[0, 1], [1, 0]] as const) {
          const layout = bothLayout(w, h, withCards(asked, "hand", count), withCards(other, "hand", 4), { dock: 316 });
          const cards = handSlots(layout);
          expect(cards.map((slot) => slot.id)).toEqual(ids(asked, "hand", count));
          const canvas = { width: w, height: h, bottom: 0 };
          for (const spread of [spreadLayout(layout, canvas), anchorSpread(spreadLayout(layout, canvas), layout)]) {
            const ends = [cards[0], cards.at(-1)].map((slot) => (slot ? slot.x + slot.w / 2 : 0)) as [number, number];
            const inside = Math.round((ends[0] + ends[1]) / 2);
            expect(pick(spread, inside, h - 20), `${w}, ${count} cards, seat ${asked}`).toBeGreaterThanOrEqual(0);
            expect(Math.abs((spread.left + spread.right) / 2 - inside)).toBeLessThanOrEqual(w / 4);
            expect(spread.left).toBeGreaterThanOrEqual(0);
            expect(spread.right).toBeLessThanOrEqual(w);
          }
        }
      }
    }
  });

  it("sends a card that leaves the table to its owner's pile, whichever half it stood in", () => {
    const before = bothLayout(1280, 660, half(0), withCards(1, "play", 1), { dock: 316 });
    const after = bothLayout(1280, 660, half(0), half(1), { dock: 316 });
    const id = ids(1, "play", 1)[0] as string;
    const at = before.slots.find((slot) => slot.id === id);
    if (!at) throw new Error("no card");
    for (const owner of [0, 1]) {
      const { ghosts } = motionsBetween(before, after, () => "discard", { pileSeat: () => owner });
      const pile = after.halves?.[owner]?.piles.discard;
      if (!pile) throw new Error("no pile");
      expect((ghosts[0]?.dx ?? 0) + at.x + at.w / 2).toBeCloseTo(pile.x + pile.w / 2);
    }
  });

  it("names the seat of a player's own pile, and none of a shared one", () => {
    const layout = bothLayout(1280, 660, half(1), half(0), { dock: 316 });
    const piles = layout.slots.filter((slot) => slot.kind === "pile").map((slot) => pileOfSeat(slot.id));
    expect(piles).toContainEqual({ pile: "pile:discard", seat: 0 });
    expect(piles).toContainEqual({ pile: "pile:discard", seat: 1 });
    expect(piles).toContainEqual({ pile: "pile:encounterDiscard", seat: null });
    expect(pileOfSeat(seatPile("pile:deck", 1))).toEqual({ pile: "pile:deck", seat: 1 });
  });
});
