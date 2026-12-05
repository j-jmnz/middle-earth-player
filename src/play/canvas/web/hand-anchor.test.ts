// The risen hand on the web and the desktop (hand-anchor.ts, hand-hover.ts, docs/design-system-table.md, Pointer and keys), read on the layout layout.ts really makes at
// the widths the web draws and with hands of 1, 3, 7 and 12 cards: the spread stands over the resting hand; a hover lifts the resting card under the pointer and slides the
// spread to put that card under it; the part of the spread over the table's rows is outside the hand; the lower part of every spread card takes the click.
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { anchorShift, anchorSpread, restingStrip, shiftSpread, slideShift } from "./hand-anchor.ts";
import { openingAt } from "./hand-open.ts";
import { hoverCard, liftedRect, restingCardAt, risenCardAt } from "../hand-hover.ts";
import { spreadLayout, type Spread } from "../hand-scrub.ts";
import { restingHand, restingPoints } from "../../../../test/harness/web/hand-layout.ts";
import type { TableLayout } from "../../layout/layout.ts";

const WIDTHS = [844, 1280, 1920, 2560, 3440] as const;
const COUNTS = [1, 3, 7, 12] as const;
const laid = (count: number, width: number): TableLayout => restingHand(count, width);
const drawn = (layout: TableLayout): Spread => anchorSpread(spreadLayout(layout, { width: layout.width, height: layout.height, bottom: 0 }), layout);

describe("the risen hand over the resting hand", () => {
  for (const width of WIDTHS) {
    for (const count of COUNTS) {
      it(`stands over the resting hand inside the hand's room: ${count} cards at ${width} pt`, () => {
        const layout = laid(count, width);
        const risen = drawn(layout);
        expect(layout.slots.filter((slot) => slot.zone === "hand" && slot.kind === "card")).toHaveLength(count);
        // Inside the canvas's room and over the hand's zone, never under the command column (outside the layout's width).
        const zone = layout.zones.hand;
        expect(risen.left).toBeGreaterThanOrEqual(Math.min(zone.x, risen.room.left) - 1e-6);
        expect(risen.right).toBeLessThanOrEqual(Math.max(zone.x + zone.w, risen.room.right) + 1e-6);
        expect(risen.right).toBeLessThanOrEqual(layout.width - risen.room.left + 1e-6);
        // The strip stays the zone's, as the phone's, so a finger's scrub starts on the whole strip.
        expect(risen.strip).toEqual(zone);
      });
    }
  }

  it("is the centred spread moved sideways: heights, sizes and the strip stay", () => {
    const layout = laid(3, 2560);
    const centred = spreadLayout(layout, { width: layout.width, height: layout.height, bottom: 0 });
    const shift = anchorShift(centred, layout);
    const moved = shiftSpread(centred, shift);
    expect(shift).toBeLessThan(0);
    expect(moved.slots.map((slot) => [slot.y, slot.w, slot.h, slot.tilt])).toEqual(centred.slots.map((slot) => [slot.y, slot.w, slot.h, slot.tilt]));
    expect(moved.centers).toEqual(moved.slots.map((slot) => slot.x + slot.w / 2));
    expect(moved.strip).toBe(centred.strip);
    expect(shiftSpread(centred, 0)).toBe(centred);
  });

  it("centres a spread wider than the hand's zone, and moves nothing for an empty hand", () => {
    const layout = laid(12, 844);
    const spread = spreadLayout(layout, { width: layout.width, height: layout.height, bottom: 0 });
    expect(Math.abs(anchorShift(spread, layout))).toBeLessThan(8);
    expect(anchorShift({ ...spread, slots: [] }, layout)).toBe(0);
    expect(slideShift({ ...spread, slots: [] }, layout, 0, 100)).toBe(0);
  });

  it("cuts the mouse's strip to the resting hand's width and keeps the zone's height", () => {
    const layout = laid(3, 2560);
    const risen = drawn(layout);
    const cut = restingStrip(risen, layout);
    const hand = layout.slots.filter((slot) => slot.zone === "hand");
    expect(cut.strip.x).toBeCloseTo(Math.min(...hand.map((slot) => slot.x)));
    expect(cut.strip.x + cut.strip.w).toBeCloseTo(Math.max(...hand.map((slot) => slot.x + slot.w)));
    expect([cut.strip.y, cut.strip.h]).toEqual([risen.strip.y, risen.strip.h]);
  });
});

describe("a hover on a resting card (rule: the card pointed at is the card lifted)", () => {
  for (const width of WIDTHS) {
    for (const count of COUNTS) {
      it(`lifts the resting card under the pointer and holds the pointer inside the risen hand: ${count} cards at ${width} pt`, () => {
        const layout = laid(count, width);
        const base = drawn(layout);
        const hand = layout.slots.filter((slot) => slot.zone === "hand" && slot.kind === "card");
        const cut = restingStrip(base, layout);
        hand.forEach((slot, at) => {
          const points = restingPoints(layout, slot);
          expect(points.length, `${slot.id} has a free point`).toBeGreaterThan(0);
          for (const { x, y } of points) {
            const card = hoverCard(cut, layout.slots, x, y, false);
            expect(card, `${slot.id} at ${x},${y} lifts the card it is on`).toBe(at);
            // The hand opens with the spread slid to put that card under the pointer; the card lifted is the one drawn there, so the next move does not move the lift.
            const opening = openingAt(base, layout, x, y);
            const slid = restingStrip(shiftSpread(base, opening.shift), layout);
            expect(risenCardAt(slid, x, y, opening.card), `${slot.id} keeps the lift at ${x},${y}`).toBe(opening.card);
            expect(risenCardAt(slid, x, y, -1), `${slot.id} is the card drawn under the pointer at ${x},${y}`).toBe(opening.card);
          }
        });
      });

      it(`slides the spread so the lifted card's visible slice is under the pointer, or as near as the room allows: ${count} cards at ${width} pt`, () => {
        const layout = laid(count, width);
        const base = drawn(layout);
        const hand = layout.slots.filter((slot) => slot.zone === "hand" && slot.kind === "card");
        const zone = layout.zones.hand;
        hand.forEach((slot, at) => {
          const x = slot.x + slot.w / 2;
          const shift = slideShift(base, layout, at, x);
          const slid = shiftSpread(base, shift);
          // The spread never leaves the hand's room, whatever the pointer's x.
          expect(slid.left).toBeGreaterThanOrEqual(Math.min(zone.x, slid.room.left) - 1e-6);
          expect(slid.right).toBeLessThanOrEqual(Math.max(zone.x + zone.w, slid.room.right) + 1e-6);
          // Unless the room held it, the slice of card `at` is centred under the pointer; held, the shift is a limit: the same for a pointer any distance further out.
          const mine = slid.slots[at];
          const next = slid.slots[at + 1];
          const slice = (mine?.x ?? 0) + Math.min(next ? next.x - (mine?.x ?? 0) : (mine?.w ?? 0), mine?.w ?? 0) / 2;
          const held = shift === slideShift(base, layout, at, x + 1e5) || shift === slideShift(base, layout, at, x - 1e5);
          expect(held || Math.abs(slice - x) < 1e-6, `${at} is under the pointer or held`).toBe(true);
        });
      });
    }
  }
});

describe("a hover on the last resting card of a wide canvas", () => {
  for (const [count, width] of [[3, 1920], [7, 1920], [3, 2560], [7, 2560], [7, 3440]] as const) {
    it(`lifts the card drawn under the pointer, nearer than the unslid spread's: ${count} cards at ${width} pt`, () => {
      const layout = laid(count, width);
      const base = drawn(layout);
      const hand = layout.slots.filter((slot) => slot.zone === "hand" && slot.kind === "card");
      const last = hand[count - 1];
      if (!last) throw new Error("no card");
      const x = last.x + last.w / 2;
      const y = layout.zones.hand.y + 4;
      const opening = openingAt(base, layout, x, y);
      const unslid = risenCardAt(restingStrip(base, layout), x, y, -1);
      // The slide moves the spread toward the pointer, so the card lifted is never further from the resting card than the unslid spread's was.
      expect(opening.shift).not.toBe(0);
      expect(Math.abs(opening.card - (count - 1))).toBeLessThanOrEqual(Math.abs(unslid - (count - 1)));
      expect(opening.card).toBeGreaterThanOrEqual(unslid);
    });
  }

  it("is the resting card itself for the middle card of 3, which the anchor already centres, at every width", () => {
    for (const width of WIDTHS) {
      const layout = laid(3, width);
      const slot = layout.slots.filter((card) => card.zone === "hand" && card.kind === "card")[1];
      if (!slot) throw new Error("no card");
      expect(openingAt(drawn(layout), layout, slot.x + slot.w / 2, layout.zones.hand.y + 4).card, `${width}`).toBe(1);
    }
  });
});

describe("the part of the spread over the table's rows (rule: the hand is the strip and the cards below the zone's top)", () => {
  for (const width of WIDTHS) {
    for (const count of COUNTS) {
      it(`is outside the hand, on the lifted card too, and a pointer below the zone's top takes the card under it: ${count} cards at ${width} pt`, () => {
        const layout = laid(count, width);
        const risen = restingStrip(drawn(layout), layout);
        const top = layout.zones.hand.y;
        for (let at = 0; at < count; at += 1) {
          const rect = liftedRect(risen, at);
          const slot = risen.slots[at];
          if (!rect || !slot) throw new Error("no card");
          // Above the zone's top is a row of the table, on the lifted card or over the spread cards.
          expect(risenCardAt(risen, rect.x + rect.w / 2, Math.min(top - 1, rect.y + 2), at), `lifted ${at} above the zone`).toBe(-1);
          expect(risenCardAt(risen, slot.x + slot.w / 2, top - 1, -1), `card ${at} above the zone`).toBe(-1);
          expect(hoverCard(risen, layout.slots, slot.x + slot.w / 2, top - 1, true, at)).toBe(-1);
          // The lower part of the card inside the zone takes the click: its visible slice, a few points under the top.
          const next = risen.slots[at + 1];
          const sliceX = slot.x + Math.min(next ? next.x - slot.x : slot.w, slot.w) / 2;
          expect(risenCardAt(risen, sliceX, top + 3, -1), `card ${at} in the zone`).toBe(at);
        }
      });
    }
  }

  it("closes a pointer beside a short hand on a wide canvas, where the resting hand is not", () => {
    const layout = laid(3, 2560);
    const risen = restingStrip(drawn(layout), layout);
    const zone = layout.zones.hand;
    expect(restingCardAt(risen, layout.slots, zone.x + zone.w - 10, zone.y + zone.h - 5)).toBe(-1);
    expect(risenCardAt(risen, zone.x + zone.w - 10, zone.y + zone.h - 5, -1)).toBe(-1);
  });
});

describe("the web's spread module", () => {
  it("imports no value from the hit test or the spread module the web variant replaces, which would make the web bundle load them in a cycle", () => {
    const source = readFileSync(new URL("./hand-anchor.ts", import.meta.url), "utf8");
    const imports = [...source.matchAll(/^import (?!type )[^;]*from "([^"]+)"/gm)].map((match) => match[1]);
    expect(imports).toEqual([]);
  });
});
