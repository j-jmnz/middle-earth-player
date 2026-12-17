import { describe, expect, it } from "vitest";

import type { Rect, TableLayout } from "./layout";
import { readerSpot, spotAt, spotRects } from "./spots";

const r = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
const zone = (rect: Rect) => rect;
const none = r(0, 0, 0, 0);
const layout = {
  zones: { questStage: zone(r(0, 0, 100, 60)), staging: zone(r(110, 0, 300, 80)), activeLocation: zone(r(0, 100, 60, 80)), secondActiveLocation: none, engaged: zone(r(110, 100, 300, 90)), play: zone(r(0, 200, 400, 80)), hand: zone(r(0, 300, 400, 80)) },
  piles: { deck: r(500, 300, 50, 70), discard: r(560, 300, 50, 70), encounterDeck: r(500, 10, 50, 70), encounterDiscard: r(560, 10, 50, 70) },
} as unknown as Pick<TableLayout, "zones" | "piles">;

describe("the spots of a table", () => {
  it("are the zones and piles with room, under the shown seat's name, and the hand and the play area are none", () => {
    const names = spotRects(layout, 1).map((one) => one.spot);
    expect(names).toEqual(["quest", "staging", "location", "engaged:1", "deck:1", "discard:1", "encounterDeck", "encounterDiscard"]);
  });

  it("name a seat's own places only for a seat of the room", () => {
    expect(spotRects(layout, 2).map((one) => one.spot)).not.toContain("engaged:2");
    expect(spotRects(layout, 2).map((one) => one.spot)).toEqual(["quest", "staging", "location", "encounterDeck", "encounterDiscard"]);
  });

  it("find the smallest rect under a point, and none on empty ground", () => {
    const spots = spotRects(layout, 0);
    expect(spotAt(spots, 150, 40)?.spot).toBe("staging");
    expect(spotAt(spots, 510, 20)?.spot).toBe("encounterDeck");
    expect(spotAt(spots, 450, 150)).toBeNull();
    const nested = [{ spot: "staging" as const, rect: r(0, 0, 300, 300) }, { spot: "deck:0" as const, rect: r(10, 10, 20, 20) }];
    expect(spotAt(nested, 15, 15)?.spot).toBe("deck:0");
  });
});

describe("the spot a screen reader's heading or pile stands for", () => {
  it("is the zone's or pile's place, the seat's own for a seat's zone", () => {
    expect(["questStage", "staging", "activeLocation", "secondActiveLocation", "encounterDeck", "encounterDiscard"].map((zone) => readerSpot(zone, 0))).toEqual(["quest", "staging", "location", "location2", "encounterDeck", "encounterDiscard"]);
    expect(["engaged", "deck", "discard"].map((zone) => readerSpot(zone, 1))).toEqual(["engaged:1", "deck:1", "discard:1"]);
  });

  it("is none for the hand, the play area, a second deck, or the own places of a seat the room does not have", () => {
    expect(["hand", "play", "corsairDeck", "victory"].map((zone) => readerSpot(zone, 0))).toEqual([null, null, null, null]);
    expect(readerSpot("deck", 2)).toBeNull();
    expect(readerSpot("staging", 2)).toBe("staging");
  });
});
