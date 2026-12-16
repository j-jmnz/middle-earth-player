import { describe, expect, it } from "vitest";

import { heardOf } from "./heard";
import type { Mark } from "./marks-of";

const box = { x: 0, y: 0, w: 10, h: 10 };
const ring = (why: "look" | "pick" | "open" | "point", seat: 0 | 1 = 1): Mark => ({ kind: "ring", key: `${seat}:ring:i1`, seat, rect: box, label: "Gimli", box, point: why === "point" ? 1 : null, card: "i1", why });
const names = ["Aragorn", "Gimli"];
const title = () => "Black Rider";

describe("what a screen reader hears of a mark", () => {
  it("is a Point at a card with the card's name, a card the other player reads, a Point at a place and the armed sign", () => {
    expect(heardOf(ring("point"), names, 0, title)).toEqual([{ key: "1:ring:i1", text: "Gimli points at Black Rider" }]);
    expect(heardOf(ring("open"), names, 0, title)).toEqual([{ key: "1:ring:i1", text: "Gimli" }]);
    const spot: Mark = { kind: "spot", key: "1:spot:staging:1", seat: 1, rect: box, label: "Gimli points at the staging area", point: 1, box };
    expect(heardOf(spot, names, 0, title)).toEqual([{ key: "1:spot:staging:1", text: "Gimli points at the staging area" }]);
    const armed: Mark = { kind: "armed", key: "1:armed:act", seat: 1, label: "Gimli is about to act", box };
    expect(heardOf(armed, names, 0, title)).toEqual([{ key: "1:armed:act", text: "Gimli is about to act" }]);
  });

  it("is nothing for a look, a pick, a drag or a tag, and nothing of this player's own Point", () => {
    expect(heardOf(ring("look"), names, 0, title)).toEqual([]);
    expect(heardOf(ring("pick"), names, 0, title)).toEqual([]);
    expect(heardOf({ kind: "tag", key: "1:tag", seat: 1, label: "x", box }, names, 0, title)).toEqual([]);
    expect(heardOf(ring("point", 0), names, 0, title)).toEqual([]);
  });
});

describe("what a screen reader hears of a phrase", () => {
  it("names the sender, the card and the phrase's words", () => {
    const said = (seat: 0 | 1): Mark => ({ kind: "ring", key: `${seat}:ring:i1`, seat, rect: box, label: "Gimli: I need help here", box, point: 1, card: "i1", why: "point", say: "needHelp" });
    expect(heardOf(said(1), names, 0, title)).toEqual([{ key: "1:ring:i1", text: "Gimli says on Black Rider: I need help here" }]);
    expect(heardOf(said(0), names, 0, title)).toEqual([]);
  });
});
