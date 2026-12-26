// The finger's risen hand on the web and the desktop (hand-anchor.ts, docs/design-system-table.md, Pointer and keys), read on the layout layout.ts really makes at the widths
// the web draws and with hands of 1, 3, 7 and 12 cards: the spread stands over the resting hand.
import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { anchorShift, anchorSpread } from "./hand-anchor.ts";
import { spreadLayout, type Spread } from "../hand-scrub.ts";
import { restingHand } from "../../../../test/harness/web/hand-layout.ts";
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
    const moved = anchorSpread(centred, layout);
    expect(anchorShift(centred, layout)).toBeLessThan(0);
    expect(moved.slots.map((slot) => [slot.y, slot.w, slot.h, slot.tilt])).toEqual(centred.slots.map((slot) => [slot.y, slot.w, slot.h, slot.tilt]));
    expect(moved.centers).toEqual(moved.slots.map((slot) => slot.x + slot.w / 2));
    expect(moved.strip).toBe(centred.strip);
  });

  it("centres a spread wider than the hand's zone, and moves nothing for an empty hand", () => {
    const layout = laid(12, 844);
    const spread = spreadLayout(layout, { width: layout.width, height: layout.height, bottom: 0 });
    expect(Math.abs(anchorShift(spread, layout))).toBeLessThan(8);
    expect(anchorShift({ ...spread, slots: [] }, layout)).toBe(0);
  });
});

describe("the web's spread module", () => {
  it("imports no value from the hit test or the spread module the web variant replaces, which would make the web bundle load them in a cycle", () => {
    const source = readFileSync(new URL("./hand-anchor.ts", import.meta.url), "utf8");
    const imports = [...source.matchAll(/^import (?!type )[^;]*from "([^"]+)"/gm)].map((match) => match[1]);
    expect(imports).toEqual([]);
  });
});
