// What the Alt look shows and where it stands (web/alt-look-place.ts): the target of a pointer, the size (60 % of the block's height) and the place in the half
// the pointer is not in, at each edge and corner of the bounds, at the fit factors 1 and 2, with a side margin (a wide window's fog).
import { describe, expect, it } from "vitest";

import { ALT_LOOK_GAP, ALT_LOOK_MARGIN, altLookPlace, altLookSize, altLookTarget } from "./alt-look-place.ts";
import { contextTarget } from "./hand-pointer.ts";
import { previewSideSize } from "../../cards/preview-size.ts";
import type { CardSlot, Rect } from "../../layout/layout.ts";

const slot = (extra: Partial<CardSlot>): CardSlot => ({ id: "a", code: "01001", zone: "play", kind: "card", exhausted: false, faceDown: false, landscape: false, resources: 0, damage: 0, progress: 0, tilt: 0, count: 0, committed: false, x: 0, y: 0, w: 80, h: 112, ...extra });

describe("altLookTarget", () => {
  const hero = slot({ id: "hero" });
  const slots = [hero, slot({ id: "back", faceDown: true }), slot({ id: "under", faceDown: true, opens: "loc" }), slot({ id: "loc" }), slot({ id: "pile", kind: "pile", count: 3 }), slot({ id: "dead", faceDown: true, dead: true }), slot({ id: "held", faceDown: true, held: true }), slot({ id: "hand1", zone: "hand" })];
  const by = (id: string) => slots.find((candidate) => candidate.id === id);
  const target = (risen: string | undefined, id: string | undefined) => altLookTarget(contextTarget(risen, id === undefined ? undefined : by(id)), slots);

  it("is the face-up card under the pointer, as a right click opens it", () => {
    expect(target(undefined, "hero")?.id).toBe("hero");
  });

  it("is the risen hand card when one is under the pointer, whatever the table has there", () => {
    expect(target("hand1", "hero")?.id).toBe("hand1");
    expect(target("hand1", undefined)?.id).toBe("hand1");
  });

  it("is the location a facedown card lies under", () => {
    expect(target(undefined, "under")?.id).toBe("loc");
  });

  it("shows nothing for a pile (its right click opens a list), a facedown card, a prisoner, a Reanimated Dead, empty ground or a card no slot holds", () => {
    for (const id of ["pile", "back", "dead", "held"]) expect(target(undefined, id)).toBeNull();
    expect(target(undefined, undefined)).toBeNull();
    expect(target("gone", undefined)).toBeNull();
  });
});

describe("altLookSize", () => {
  it("is 60 % of the block's height in the card's shape, at each fit factor, and under the preview's size", () => {
    for (const f of [1, 1.5, 2]) {
      const bounds: Rect = { x: 0, y: 0, w: 1280 * f, h: 720 * f };
      const upright = altLookSize(bounds, false, f);
      expect(upright.h).toBeCloseTo(bounds.h * 0.6, 5);
      expect(upright.w / upright.h).toBeCloseTo(0.705, 5);
      expect(upright.h).toBeLessThan(previewSideSize(bounds.w, bounds.h, false, f).height);
    }
    const size = altLookSize({ x: 0, y: 0, w: 1280, h: 720 }, false, 1);
    expect(Math.round(size.h)).toBe(432);
    expect(Math.round(size.w)).toBe(305);
  });

  it("caps a sideways card's width at 45 % of the block's, and keeps its shape", () => {
    const bounds: Rect = { x: 0, y: 0, w: 1280, h: 720 };
    const size = altLookSize(bounds, true, 1);
    expect(size.w).toBeCloseTo(576, 5);
    expect(size.w / size.h).toBeCloseTo(1 / 0.705, 5);
    expect(size.h).toBeLessThanOrEqual(432);
  });

  it("keeps a lower limit in a small block, never past the block", () => {
    expect(altLookSize({ x: 0, y: 0, w: 400, h: 200 }, false, 1).h).toBe(160);
    expect(altLookSize({ x: 0, y: 0, w: 400, h: 120 }, false, 1).h).toBe(120);
  });
});

// The block of a window at factor f, with `side` points of fog each side; a card 80 by 112 times f at a place of the block.
const CASES: readonly { name: string; at: (b: Rect, c: { w: number; h: number }) => { x: number; y: number } }[] = [
  { name: "the top left corner", at: (b) => ({ x: b.x, y: b.y }) },
  { name: "the top edge", at: (b, c) => ({ x: b.x + b.w / 2 - c.w / 2, y: b.y }) },
  { name: "the top right corner", at: (b, c) => ({ x: b.x + b.w - c.w, y: b.y }) },
  { name: "the left edge", at: (b, c) => ({ x: b.x, y: b.y + b.h / 2 - c.h / 2 }) },
  { name: "the middle", at: (b, c) => ({ x: b.x + b.w / 2 - c.w / 2, y: b.y + b.h / 2 - c.h / 2 }) },
  { name: "the right edge", at: (b, c) => ({ x: b.x + b.w - c.w, y: b.y + b.h / 2 - c.h / 2 }) },
  { name: "the bottom left corner", at: (b, c) => ({ x: b.x, y: b.y + b.h - c.h }) },
  { name: "the bottom edge", at: (b, c) => ({ x: b.x + b.w / 2 - c.w / 2, y: b.y + b.h - c.h }) },
  { name: "the bottom right corner", at: (b, c) => ({ x: b.x + b.w - c.w, y: b.y + b.h - c.h }) },
];

const inside = (inner: Rect, rect: Rect) => rect.x >= inner.x - 1e-6 && rect.y >= inner.y - 1e-6 && rect.x + rect.w <= inner.x + inner.w + 1e-6 && rect.y + rect.h <= inner.y + inner.h + 1e-6;

describe("altLookPlace", () => {
  for (const factor of [1, 2]) {
    for (const side of [0, 160 * factor]) {
      const bounds: Rect = { x: side, y: 0, w: 1280 * factor, h: 720 * factor };
      const card = { w: 80 * factor, h: 112 * factor };
      const size = altLookSize(bounds, false, factor);
      const gap = ALT_LOOK_GAP * factor;
      const margin = ALT_LOOK_MARGIN * factor;
      const inner: Rect = { x: bounds.x + margin, y: bounds.y + margin, w: bounds.w - 2 * margin, h: bounds.h - 2 * margin };
      for (const spot of CASES) {
        it(`stands inside the bounds, in the half the pointer is not in, at its full size: ${spot.name}, factor ${factor}, side margin ${side}`, () => {
          const at = spot.at(bounds, card);
          const anchor: Rect = { x: at.x, y: at.y, w: card.w, h: card.h };
          const pointer = { x: anchor.x + anchor.w / 2, y: anchor.y + anchor.h / 2 };
          const box = altLookPlace({ anchor, pointer, bounds, size, gap, margin });
          expect(inside(inner, box)).toBe(true);
          const middle = bounds.x + bounds.w / 2;
          if (pointer.x < middle) expect(box.x).toBeGreaterThanOrEqual(middle);
          else expect(box.x + box.w).toBeLessThanOrEqual(middle);
          expect(box.w).toBeCloseTo(size.w, 5);
        });
      }
    }
  }

  const bounds: Rect = { x: 0, y: 0, w: 1000, h: 720 };
  const size = { w: 305, h: 432 };
  const card = (x: number, y: number): Rect => ({ x, y, w: 80, h: 112 });

  it("flips once, at the bounds' middle, whatever the row: a pointer left of it puts the look right of it and the reverse", () => {
    for (const y of [20, 300, 600]) {
      const left = altLookPlace({ anchor: card(100, y), pointer: { x: 499, y: y + 50 }, bounds, size, gap: 12, margin: 8 });
      expect(left.x).toBeGreaterThanOrEqual(500);
      const right = altLookPlace({ anchor: card(700, y), pointer: { x: 500, y: y + 50 }, bounds, size, gap: 12, margin: 8 });
      expect(right.x + right.w).toBeLessThanOrEqual(500);
    }
  });

  it("stands next to the middle for a card well inside the other half, and next to the card when it reaches across", () => {
    expect(altLookPlace({ anchor: card(100, 300), pointer: { x: 140, y: 350 }, bounds, size, gap: 12, margin: 8 })).toEqual({ x: 500, y: 300 + 56 - 216, w: 305, h: 432 });
    expect(altLookPlace({ anchor: card(460, 300), pointer: { x: 470, y: 350 }, bounds, size, gap: 12, margin: 8 }).x).toBe(552);
    expect(altLookPlace({ anchor: card(900, 300), pointer: { x: 940, y: 350 }, bounds, size, gap: 12, margin: 8 }).x).toBe(500 - 305);
  });

  it("holds itself inside the bounds' top and foot, 8 in", () => {
    expect(altLookPlace({ anchor: card(20, 4), pointer: { x: 40, y: 20 }, bounds, size, gap: 12, margin: 8 }).y).toBe(8);
    const foot = altLookPlace({ anchor: card(20, 600), pointer: { x: 40, y: 620 }, bounds, size, gap: 12, margin: 8 });
    expect(foot.y + foot.h).toBe(720 - 8);
  });

  it("is shrunk, with its shape, only when the half has no room for its width", () => {
    const narrow: Rect = { x: 0, y: 0, w: 500, h: 720 };
    const box = altLookPlace({ anchor: card(100, 300), pointer: { x: 140, y: 350 }, bounds: narrow, size, gap: 12, margin: 8 });
    // The right half runs from 250 to 492: 242 wide.
    expect(box.x).toBe(250);
    expect(box.w).toBe(242);
    expect(box.h).toBeCloseTo((432 * 242) / 305, 5);
  });
});
