import { describe, expect, it } from "vitest";

import { chipSize, createPlacer, fitName, targetOf, textWidth, type Avoid } from "./chip-place";
import type { Rect } from "../../../play/layout/layout";

const frame = { width: 800, height: 400 };
const card = { x: 100, y: 100, w: 50, h: 70 };
const none: Avoid = { slots: [], words: [], reserved: [] };
const meets = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const placer = (avoid: Partial<Avoid> = {}, s = 1) => createPlacer(frame, s, { ...none, ...avoid });

describe("the size of a chip", () => {
  it("is one line up to the cap, and two lines at the cap beyond it, at every scale", () => {
    expect(chipSize("Gimli", 1)).toEqual({ w: 52, h: 22, lines: 1 });
    expect(chipSize("Gimli", 2)).toEqual({ w: 104, h: 44, lines: 1 });
    expect(chipSize("Aragorn points at the second active location in the quest", 1)).toEqual({ w: 260, h: 37, lines: 2 });
    expect(chipSize("Aragorn points at the second active location in the quest", 1.5)).toEqual({ w: 390, h: 55.5, lines: 2 });
  });

  it("is as wide as its text and its padding, not the cap", () => {
    const text = chipSize("Aragorn points at the staging area", 1);
    expect(text.lines).toBe(1);
    expect(text.w).toBeLessThan(215);
    expect(text.w).toBeGreaterThan(textWidth("Aragorn points at the staging area") + 20);
    expect(chipSize("Aragorn is about to act", 1).w).toBeLessThan(150);
  });

  it("keeps the place of a long label by cutting the name", () => {
    const make = (name: string) => `${name} points at the encounter discard pile`;
    expect(fitName("Aragorn", make)).toBe(make("Aragorn"));
    const cut = fitName("Bartholomew the Wanderer of the Westernesse", make);
    expect(cut.endsWith("points at the encounter discard pile")).toBe(true);
    expect(cut.length).toBeLessThan(make("Bartholomew the Wanderer of the Westernesse").length);
    expect(cut).toContain("…");
  });
});

describe("where a chip stands", () => {
  it("is centred above the card, or below it for a Point, inside the canvas", () => {
    expect(placer().near({ label: "Gimli", rect: card, prefer: "above" })).toEqual({ x: 100 + 25 - 26, y: 100 - 22 - 6, w: 52, h: 22 });
    expect(placer().near({ label: "Gimli", rect: card, prefer: "below" }).y).toBe(100 + 70 + 6);
    expect(placer().near({ label: "Gimli points at the encounter discard pile", rect: { ...card, x: 0 }, prefer: "above" }).x).toBe(0);
  });

  it("is the box it is drawn in: its size follows the scale", () => {
    const box = placer({}, 2).near({ label: "Gimli", rect: { ...card, y: 200 }, prefer: "above" });
    expect(box).toMatchObject({ w: 104, h: 44, y: 200 - 44 - 12 });
  });

  it("takes the other side when its first covers a word of the canvas or a pile's caption", () => {
    const words = [{ x: 90, y: 180, w: 120, h: 22 }];
    expect(placer({ words }).near({ label: "Gimli points here", rect: card, prefer: "below" }).y).toBe(100 - 22 - 6);
    const caption = [{ x: 90, y: 70, w: 120, h: 22 }];
    expect(placer({ words: caption }).near({ label: "Gimli points here", rect: card, prefer: "above" }).y).toBe(100 + 70 + 6);
  });

  it("does not stand over another card, the piles included", () => {
    const under = { x: 90, y: 176, w: 70, h: 90 };
    expect(placer({ slots: [under] }).near({ label: "Gimli", rect: card, prefer: "below" }).y).toBe(100 - 22 - 6);
  });

  it("does not stand over the card it names when there is no room above it: it goes below, then beside", () => {
    const top = { x: 100, y: 10, w: 50, h: 70 };
    expect(placer().near({ label: "Gimli", rect: top, prefer: "above" }).y).toBe(10 + 70 + 6);
    const word = { x: 90, y: 84, w: 120, h: 22 };
    const box = placer({ words: [word] }).near({ label: "Gimli points here", rect: top, prefer: "above" });
    expect(meets(box, top)).toBe(false);
    expect(meets(box, word)).toBe(false);
    expect(box.x).toBeGreaterThan(150);
  });

  it("keeps clear of the chips placed before it", () => {
    const made = placer();
    const first = made.near({ label: "Aragorn", rect: card, prefer: "above" });
    const second = made.near({ label: "Gimli", rect: { ...card, x: 130 }, prefer: "above" });
    expect(meets(first, second)).toBe(false);
  });

  it("keeps out of a ringed place and out of the room held for the prepared line", () => {
    const made = placer({ reserved: [{ x: 0, y: 340, w: 800, h: 60 }] });
    made.rings([{ x: 60, y: 60, w: 400, h: 20 }]);
    const box = made.near({ label: "Gimli", rect: { x: 100, y: 100, w: 50, h: 70 }, prefer: "above" });
    expect(meets(box, { x: 60, y: 60, w: 400, h: 20 })).toBe(false);
    const low = made.near({ label: "Gimli", rect: { x: 300, y: 300, w: 50, h: 40 }, prefer: "below" });
    expect(meets(low, { x: 0, y: 340, w: 800, h: 60 })).toBe(false);
  });

  it("gives up the cards before it covers a word, and the words last, and keeps inside the canvas when no side has room", () => {
    const slots = [{ x: 0, y: 0, w: 800, h: 400 }];
    const box = placer({ slots }).near({ label: "Gimli", rect: card, prefer: "below" });
    expect(box.y).toBe(176);
    const cover = { slots, words: [{ x: 0, y: 0, w: 800, h: 400 }] };
    expect(placer(cover).near({ label: "Gimli", rect: card, prefer: "below" })).toMatchObject({ y: 176 });
    expect(placer(cover).near({ label: "Gimli", rect: { ...card, y: 0 }, prefer: "above" }).y).toBe(76);
    const tiny = createPlacer({ width: 60, height: 40 }, 1, none).near({ label: "Gimli points at the staging area", rect: { x: 5, y: 5, w: 50, h: 30 }, prefer: "above" });
    expect(tiny).toMatchObject({ x: 0, y: 0 });
  });

  it("gives a chip a player taps a 44 pt target and keeps that target clear of the cards", () => {
    expect(targetOf({ x: 10, y: 50, w: 100, h: 22 })).toEqual({ x: 10, y: 39, w: 100, h: 44 });
    expect(targetOf({ x: 10, y: 50, w: 100, h: 55 })).toEqual({ x: 10, y: 50, w: 100, h: 55 });
    const near = { x: 90, y: 60, w: 70, h: 20 };
    const box = placer({ slots: [near] }).near({ label: "Gimli points here", rect: { ...card, y: 120 }, prefer: "above", tappable: true });
    expect(meets(targetOf(box), near)).toBe(false);
  });
});

describe("the sign at the canvas's right edge", () => {
  it("stands at the edge, right-aligned, and rises above the cards it would cover", () => {
    const free = placer().edge({ label: "Gimli is about to act", top: 318 });
    expect(free.x + free.w).toBe(796);
    expect(free.y).toBe(318);
    const slot = { x: 700, y: 300, w: 90, h: 60 };
    const raised = placer({ slots: [slot] }).edge({ label: "Gimli is about to act", top: 318 });
    expect(meets(raised, slot)).toBe(false);
    expect(raised.y).toBeLessThan(318);
  });

  it("keeps clear of a second sign", () => {
    const made = placer();
    const first = made.edge({ label: "Aragorn is about to pass", top: 318 });
    const second = made.edge({ label: "Gimli is about to act", top: 318 });
    expect(meets(first, second)).toBe(false);
  });
});

describe("the scenes of the live screenshots", () => {
  const view = { width: 844, height: 390 };
  const frodo = { x: 98, y: 236, w: 57, h: 78 };
  const deck = { x: 6, y: 247, w: 44, h: 56 };
  const handRow = [frodo, { x: 157, y: 236, w: 57, h: 78 }, { x: 217, y: 236, w: 57, h: 78 }, { x: 280, y: 236, w: 57, h: 78 }, { x: 53, y: 247, w: 38, h: 56 }];
  const hand = [8, 68, 128, 188, 248].map((x) => ({ x, y: 342, w: 56, h: 60 }));

  it("keeps the chip of a Point at the deck off the first hero's title", () => {
    const placer = createPlacer(view, 0.875, { slots: [deck, ...handRow, ...hand], words: [{ x: 14, y: 303, w: 30, h: 14 }, { x: 56, y: 262, w: 32, h: 14 }], reserved: [] });
    const box = placer.near({ label: "You point at your deck", rect: deck, prefer: "above", tappable: true });
    for (const one of [...handRow, ...hand]) expect(meets(targetOf(box), one)).toBe(false);
    expect(meets(box, { x: 14, y: 303, w: 30, h: 14 })).toBe(false);
    // Still tied to the deck: within a chip's height of its top edge.
    expect(Math.abs(box.y + box.h - deck.y)).toBeLessThan(60);
  });

  const quest = { x: 6, y: 70, w: 86, h: 60 };
  const staging = { x: 96, y: 58, w: 410, h: 82 };
  const words = [{ x: 6, y: 145, w: 86, h: 14 }, { x: 103, y: 145, w: 90, h: 14 }, { x: 100, y: 62, w: 40, h: 12 }];
  const encounter = { x: 510, y: 72, w: 36, h: 52 };

  it("keeps a look chip of the quest card outside the ring of the staging Point, and as wide as its text", () => {
    const placer = createPlacer(view, 0.875, { slots: [quest, encounter, ...handRow, ...hand], words, reserved: [] });
    placer.rings([staging]);
    const point = placer.near({ label: "Aragorn points at the staging area", rect: staging, prefer: "above", tappable: true });
    const look = placer.near({ label: "Aragorn", rect: quest, prefer: "above" });
    expect(meets(look, staging)).toBe(false);
    expect(meets(look, quest)).toBe(false);
    expect(meets(look, point)).toBe(false);
    for (const one of words) expect(meets(look, one)).toBe(false);
    expect(look.w).toBe(chipSize("Aragorn", 0.875).w);
    expect(point.w).toBeLessThan(215);
  });

  it("makes the chip of a sign as wide as its words", () => {
    const placer = createPlacer(view, 0.875, { slots: [], words: [], reserved: [] });
    const armed = placer.edge({ label: "Aragorn is about to act", top: 300 });
    expect(armed.w).toBe(chipSize("Aragorn is about to act", 0.875).w);
    expect(armed.w).toBeLessThan(140);
  });
});
