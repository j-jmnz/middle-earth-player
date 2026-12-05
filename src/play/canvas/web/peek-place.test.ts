// What the Alt look shows and where it stands (peek-place.ts): the target of a pointer, the size and the place beside the card at each edge and corner of the block, at
// the fit factors 1 and 2, with a side margin (a wide window's fog), and on the dock's side.
import { describe, expect, it } from "vitest";

import { PEEK_GAP, PEEK_MARGIN, peekPlace, peekSize, peekTarget } from "./peek-place.ts";
import { previewSideSize } from "../../cards/preview-size.ts";
import type { CardSlot, Rect } from "../../layout/layout.ts";

const slot = (extra: Partial<CardSlot>): CardSlot => ({ id: "a", code: "01001", zone: "play", kind: "card", exhausted: false, faceDown: false, landscape: false, resources: 0, damage: 0, progress: 0, tilt: 0, count: 0, committed: false, x: 0, y: 0, w: 80, h: 112, ...extra });

describe("peekTarget", () => {
  const hero = slot({ id: "hero" });
  const slots = [hero, slot({ id: "back", faceDown: true }), slot({ id: "under", faceDown: true, opens: "loc" }), slot({ id: "loc" }), slot({ id: "pile", kind: "pile", count: 3 }), slot({ id: "dead", faceDown: true, dead: true }), slot({ id: "held", faceDown: true, held: true }), slot({ id: "hand1", zone: "hand" })];
  const by = (id: string) => slots.find((candidate) => candidate.id === id);

  it("is the face-up card under the pointer, as a right click opens it", () => {
    expect(peekTarget(undefined, by("hero"), slots)?.id).toBe("hero");
  });

  it("is the risen hand card when one is under the pointer, whatever the table has there", () => {
    expect(peekTarget("hand1", by("hero"), slots)?.id).toBe("hand1");
    expect(peekTarget("hand1", undefined, slots)?.id).toBe("hand1");
  });

  it("is the location a facedown card lies under", () => {
    expect(peekTarget(undefined, by("under"), slots)?.id).toBe("loc");
  });

  it("shows nothing for a pile (its right click opens a list), a facedown card, a prisoner, a Reanimated Dead, empty ground or a card no slot holds", () => {
    for (const id of ["pile", "back", "dead", "held"]) expect(peekTarget(undefined, by(id), slots)).toBeNull();
    expect(peekTarget(undefined, undefined, slots)).toBeNull();
    expect(peekTarget("gone", undefined, slots)).toBeNull();
  });
});

describe("peekSize", () => {
  it("is the preview's size on a wide screen in the block, upright and sideways, at each fit factor", () => {
    for (const f of [1, 1.5, 2]) {
      const bounds: Rect = { x: 0, y: 0, w: 1280 * f, h: 720 * f };
      expect(peekSize(bounds, false, f)).toEqual({ w: previewSideSize(bounds.w, bounds.h, false, f).width, h: previewSideSize(bounds.w, bounds.h, false, f).height });
      expect(peekSize(bounds, true, f).w).toBeGreaterThan(peekSize(bounds, true, f).h);
    }
    expect(peekSize({ x: 0, y: 0, w: 1280, h: 720 }, false, 1)).toEqual({ w: 437, h: 620 });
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
const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe("peekPlace", () => {
  for (const factor of [1, 2]) {
    for (const side of [0, 160 * factor]) {
      const bounds: Rect = { x: side, y: 0, w: 1280 * factor, h: 720 * factor };
      const card = { w: 80 * factor, h: 112 * factor };
      const size = peekSize(bounds, false, factor);
      const gap = PEEK_GAP * factor;
      const margin = PEEK_MARGIN * factor;
      const inner: Rect = { x: bounds.x + margin, y: bounds.y + margin, w: bounds.w - 2 * margin, h: bounds.h - 2 * margin };
      for (const spot of CASES) {
        it(`stands inside the block, off the card and the pointer: ${spot.name}, factor ${factor}, side margin ${side}`, () => {
          const at = spot.at(bounds, card);
          const anchor: Rect = { x: at.x, y: at.y, w: card.w, h: card.h };
          const pointer = { x: anchor.x + anchor.w / 2, y: anchor.y + anchor.h / 2 };
          const box = peekPlace({ anchor, pointer, bounds, size, gap, margin });
          expect(inside(inner, box)).toBe(true);
          expect(overlaps(box, anchor)).toBe(false);
          expect(box.x <= pointer.x && pointer.x <= box.x + box.w && box.y <= pointer.y && pointer.y <= box.y + box.h).toBe(false);
          // The full size, or shrunk to the room with the same shape.
          expect(box.w).toBeLessThanOrEqual(size.w + 1e-6);
          expect(box.w / box.h).toBeCloseTo(size.w / size.h, 5);
        });
      }
    }
  }

  const bounds: Rect = { x: 0, y: 0, w: 1280, h: 720 };
  const size = { w: 437, h: 620 };
  const card = (x: number, y: number): Rect => ({ x, y, w: 80, h: 112 });

  it("stands at the left of the card, away from the dock, level with its middle, when it fits", () => {
    const anchor = card(700, 300);
    const box = peekPlace({ anchor, pointer: { x: 740, y: 350 }, bounds, size, gap: 12, margin: 8 });
    expect(box).toEqual({ x: 700 - 12 - 437, y: 300 + 56 - 310, w: 437, h: 620 });
  });

  it("stands at the right when the left has no room, and holds itself inside the block's top and foot", () => {
    const top = peekPlace({ anchor: card(20, 4), pointer: { x: 40, y: 20 }, bounds, size, gap: 12, margin: 8 });
    expect(top).toEqual({ x: 20 + 80 + 12, y: 8, w: 437, h: 620 });
    const foot = peekPlace({ anchor: card(20, 600), pointer: { x: 40, y: 620 }, bounds, size, gap: 12, margin: 8 });
    expect(foot.y + foot.h).toBe(720 - 8);
  });

  it("is shrunk to the room of the larger side when neither side holds the full size, and keeps its shape", () => {
    const narrow: Rect = { x: 0, y: 0, w: 700, h: 720 };
    const box = peekPlace({ anchor: card(300, 300), pointer: { x: 340, y: 350 }, bounds: narrow, size, gap: 12, margin: 8 });
    // Room at the left: 300 - 12 - 8 = 280; at the right: 692 - 392 = 300, so the right side's.
    expect(box.x).toBe(392);
    expect(box.w).toBe(300);
    expect(box.h).toBeCloseTo((620 * 300) / 437, 5);
  });

  it("stands over the half of the block the pointer is not in when there is no room beside the card", () => {
    const tight: Rect = { x: 0, y: 0, w: 216, h: 720 };
    const small = { w: 100, h: 140 };
    const left = peekPlace({ anchor: card(60, 300), pointer: { x: 100, y: 350 }, bounds: tight, size: small, gap: 12, margin: 8 });
    expect(left).toEqual({ x: 108, y: 300 + 56 - 70, w: 100, h: 140 });
    const right = peekPlace({ anchor: card(60, 300), pointer: { x: 120, y: 350 }, bounds: tight, size: small, gap: 12, margin: 8 });
    expect(right.x).toBe(8);
  });
});
