// docs/design-system-table.md, Tokens and effects: a damage token stands in the part of its card the next cards leave visible (user request, 2026-12-26).
import { describe, expect, it } from "vitest";

import { TOKEN, tokenSpot } from "../canvas/token-spots.ts";
import { crowdedTable } from "./crowded-table.ts";
import { shownBounds } from "./hits.ts";
import { type CardSlot, tableLayout } from "./layout.ts";
import { withTokenRoom } from "./token-room.ts";

const slot = (over: Partial<CardSlot>): CardSlot => ({ id: "a", code: "x", zone: "play", kind: "card", x: 0, y: 0, w: 60, h: 84, exhausted: false, faceDown: false, landscape: false, resources: 0, damage: 1, progress: 0, tilt: 0, count: 0, committed: false, ...over });
const roomOf = (slots: readonly CardSlot[], scale = 1) => withTokenRoom(slots, scale)[0]?.tokenRoom;

describe("the room of a damage token", () => {
  it("is the width the next card leaves, and the whole token stands in it", () => {
    const [card] = withTokenRoom([slot({}), slot({ id: "b", x: 44 })], 1);
    expect(card?.tokenRoom).toBe(44);
    const spot = tokenSpot(shownBounds(card as CardSlot), "damage", 1, card?.tokenRoom);
    expect(spot.cx + TOKEN / 2).toBeLessThanOrEqual(44);
    expect(spot.cx - TOKEN / 2).toBeGreaterThanOrEqual(0);
  });

  it("is not set where nothing lies over the corner: a card beside it, under it in the order, below the token or over the left edge only", () => {
    expect(roomOf([slot({}), slot({ id: "b", x: 60 })])).toBeUndefined();
    expect(roomOf([slot({}), slot({ id: "b", x: 30, y: 44 })])).toBeUndefined();
    expect(roomOf([slot({}), slot({ id: "b", x: -40 })])).toBeUndefined();
    expect(withTokenRoom([slot({ id: "b", x: 44 }), slot({})], 1)[1]?.tokenRoom).toBeUndefined();
  });

  it("is left alone on a card with no damage, a portrait and a card its own group narrows", () => {
    const over = slot({ id: "b", x: 44 });
    expect(roomOf([slot({ damage: 0 }), over])).toBeUndefined();
    expect(roomOf([slot({ frame: "hero" as unknown as NonNullable<CardSlot["frame"]> }), over])).toBeUndefined();
    expect(roomOf([slot({ shown: 30 }), over])).toBeUndefined();
  });

  it("reads an exhausted card as it lies on the screen, and keeps room for one token at every scale", () => {
    // Turned, the card spans x -12 to 72 and y 12 to 72: the next one at 44 leaves 56 of it.
    expect(roomOf([slot({ exhausted: true }), slot({ id: "b", x: 44 })])).toBe(56);
    expect(roomOf([slot({}), slot({ id: "b", x: 4 })], 1.5)).toBe((TOKEN + 2) * 1.5);
  });
});

describe("a crowded table", () => {
  it("gives each damaged card of a squeezed row its room, and a card with a bare corner none (tableLayout)", () => {
    const { views, piles } = crowdedTable();
    const play = Array.from({ length: 16 }, (_, at) => ({ ...views.play.entries[0], card: { ...views.play.entries[0]?.card, id: `d${at}`, damage: 1 } })) as unknown as typeof views.play.entries;
    const layout = tableLayout(457, 323, { ...views, play: { ...views.play, entries: play } }, piles, { scale: 1 });
    const cards = layout.slots.filter((one) => one.zone === "play" && one.kind === "card");
    expect(cards.length).toBe(16);
    expect(cards.filter((one) => one.tokenRoom != null).length).toBeGreaterThan(8);
    for (const [at, one] of cards.entries()) {
      const rect = shownBounds(one);
      const spot = tokenSpot(rect, "damage", 1, one.tokenRoom);
      const covered = cards.slice(at + 1).map(shownBounds).some((other) => other.x < spot.cx && spot.cx < other.x + other.w && other.y < spot.cy && spot.cy < other.y + other.h);
      expect(covered, one.id).toBe(false);
    }
  });
});
