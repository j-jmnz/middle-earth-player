// The other player's marks on this table (docs/design-system-table.md, Live signals): a ring and a label for each card a seat looks at, picked, reads or points at (one ring, the strongest label), the ghost of a drag with the card's type, a tag for a
// card in a closed hand, nothing for this player's own seat, and nothing for a card this table does not draw.
import { describe, expect, it } from "vitest";

import { EMPTY_VIEW, type ViewSignal } from "../../../campaign/online/protocol";
import type { Marks } from "../../../campaign/online";
import type { CardSlot, Rect } from "../../../play/layout/layout";

import { marksOf, type Mark, type MarkContext } from "./marks-of";
import { targetOf } from "./chip-place";

const slot = (id: string, patch: Partial<CardSlot> = {}): CardSlot => ({ id, code: "x", zone: "staging", kind: "card", exhausted: false, faceDown: false, landscape: false, resources: 0, damage: 0, progress: 0, tilt: 0, x: 10, y: 20, w: 50, h: 70, ...patch }) as CardSlot;
const slots = [slot("i1"), slot("i2", { x: 100, zone: "play", exhausted: true }), slot("i3", { zone: "hand", x: 200 })];
const ctx = (patch: Partial<MarkContext> = {}): MarkContext => ({ me: 0, names: ["Aragorn", "Gimli"], slots, spots: [], words: [], openHands: false, typeOf: (id) => (id === "i1" ? "ally" : null), frame: { width: 800, height: 400 }, ...patch });
const meets = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const boxOf = (mark: Mark | undefined): Rect => (mark as { box: Rect }).box;
const view = (patch: Partial<ViewSignal>): ViewSignal => ({ ...EMPTY_VIEW, ...patch });
const board = (views: Marks["views"], points: Marks["points"] = {}, armed: Marks["armed"] = {}): Marks => ({ views, points, armed });

describe("the rings", () => {
  it("rings the card the other seat looks at, with its name", () => {
    expect(marksOf(board({ 1: view({ l: "c:i1" }) }), ctx())).toEqual([{ kind: "ring", key: "1:ring:i1", seat: 1, rect: { x: 10, y: 20, w: 50, h: 70 }, label: "Gimli", box: { x: 9, y: 96, w: 52, h: 22 }, point: null, card: "i1", why: "look" }]);
  });

  it("puts the chip of a Point at a threat dial under the dial, at the canvas's top edge, clear of the cards", () => {
    const dials = [{ spot: "threat:0" as const, rect: { x: 8, y: -48, w: 90, h: 44 } }, { spot: "threat:1" as const, rect: { x: 110, y: -48, w: 90, h: 44 } }];
    const low = [slot("q", { x: 8, y: 6, w: 60, h: 40 }), slot("q2", { x: 300, y: 200 })];
    const [mark] = marksOf(board({}, { 1: { at: "threat:0", count: 1 } }), ctx({ slots: low, spots: dials }));
    expect(mark).toMatchObject({ kind: "spot", label: "Gimli points at your threat dial", rect: dials[0]?.rect });
    expect(boxOf(mark).y).toBeGreaterThanOrEqual(0);
    for (const one of low) expect(meets(targetOf(boxOf(mark)), one)).toBe(false);
    const [theirs] = marksOf(board({}, { 1: { at: "threat:1", count: 1 } }), ctx({ spots: dials }));
    expect(theirs).toMatchObject({ label: "Gimli points at Gimli's threat dial" });
    const [seen] = marksOf(board({}, { 1: { at: "threat:1", count: 1 } }), ctx({ me: null, spots: dials }));
    expect(seen).toMatchObject({ label: "Gimli points at Gimli's threat dial" });
  });

  it("keeps the chip of a Point at a dial inside the canvas when the bar has more room under it (a peek)", () => {
    const [mark] = marksOf(board({}, { 1: { at: "threat:0", count: 1 } }), ctx({ spots: [{ spot: "threat:0" as const, rect: { x: 8, y: -140, w: 90, h: 44 } }] }));
    expect(boxOf(mark).y).toBeGreaterThanOrEqual(0);
  });

  it("keeps a Point's chip off the word of an empty zone, off the card it names and off every other card", () => {
    const high = [slot("j1", { x: 100, y: 60 }), slot("j2", { x: 160, y: 60 })];
    const word = { x: 90, y: 134, w: 120, h: 22 };
    const [mark] = marksOf(board({}, { 1: { at: "c:j1", count: 1 } }), ctx({ slots: high, words: [word] }));
    expect(mark).toMatchObject({ kind: "ring", point: 1 });
    expect(meets(boxOf(mark), { x: 100, y: 60, w: 50, h: 70 })).toBe(false);
    for (const one of [word, { x: 160, y: 60, w: 50, h: 70 }]) expect(meets(boxOf(mark), one)).toBe(false);
  });

  it("keeps a pile's caption clear too, so a Point at a deck puts its chip elsewhere", () => {
    const pile = slot("pile:deck", { kind: "pile", zone: "deck", x: 40, y: 300, w: 60, h: 80 } as Partial<CardSlot>);
    const around = [slot("i1", { x: 40, y: 200, w: 60, h: 80 }), pile];
    const spots = [{ spot: "deck:0" as const, rect: { x: 40, y: 300, w: 60, h: 80 } }];
    const [mark] = marksOf(board({}, { 1: { at: "deck:0", count: 1 } }), ctx({ me: 0, slots: around, spots }));
    expect(mark).toMatchObject({ kind: "spot", label: "Gimli points at your deck" });
    expect(meets(targetOf(boxOf(mark)), { x: 40, y: 380, w: 60, h: 16 })).toBe(false);
    expect(meets(targetOf(boxOf(mark)), { x: 40, y: 200, w: 60, h: 80 })).toBe(false);
  });

  it("keeps the chips of two marks apart, so a card's name is not read as part of a Point at the area it stands in", () => {
    const row = [slot("a", { x: 100, y: 150 }), slot("b", { x: 160, y: 150 })];
    const spots = [{ spot: "staging" as const, rect: { x: 80, y: 140, w: 200, h: 110 } }];
    const marks = marksOf(board({ 1: view({ l: "c:a" }) }, { 1: { at: "staging", count: 1 } }), ctx({ slots: row, spots }));
    expect(marks.map((mark) => mark.kind).sort()).toEqual(["ring", "spot"]);
    expect(meets(boxOf(marks[0]), boxOf(marks[1]))).toBe(false);
    for (const mark of marks) for (const one of row) expect(meets(boxOf(mark), { x: one.x, y: one.y, w: one.w, h: one.h })).toBe(false);
  });

  it("is the box the chip is drawn in at any scale: as wide as the label, up to the cap", () => {
    const spots = [{ spot: "encounterDiscard" as const, rect: { x: 600, y: 100, w: 50, h: 70 } }];
    const [one] = marksOf(board({}, { 1: { at: "encounterDiscard", count: 1 } }), ctx({ spots, scale: 1.5 }));
    expect(boxOf(one)).toMatchObject({ w: 357, h: 33 });
    expect(boxOf(one).x + boxOf(one).w).toBeLessThanOrEqual(800);
  });

  it("rings a card turned sideways where it is drawn", () => {
    const [mark] = marksOf(board({ 1: view({ p: "c:i2" }) }), ctx());
    expect(mark).toMatchObject({ kind: "ring", rect: { x: 90, y: 30, w: 70, h: 50 } });
  });

  it("gives one card one ring, with the strongest label: a Point, then open, then a pick, then a look", () => {
    const one = marksOf(board({ 1: view({ l: "c:i1", p: "c:i1", o: "c:i1" }) }), ctx());
    expect(one).toHaveLength(1);
    expect(one[0]).toMatchObject({ label: "Gimli reads this card" });
    const pointed = marksOf(board({ 1: view({ o: "c:i1" }) }, { 1: { at: "c:i1", count: 3 } }), ctx());
    expect(pointed).toHaveLength(1);
    expect(pointed[0]).toMatchObject({ label: "Gimli points here", point: 3, key: "1:ring:i1:3" });
  });

  it("rings two cards for two marks on two cards", () => {
    expect(marksOf(board({ 1: view({ l: "c:i1", p: "c:i2" }) }), ctx())).toHaveLength(2);
  });

  it("shows no mark of this player's own seat, and both seats' to a spectator", () => {
    const views = { 0: view({ l: "c:i1" }), 1: view({ l: "c:i2" }) };
    expect(marksOf(board(views), ctx({ me: 0 })).map((mark) => mark.seat)).toEqual([1]);
    expect(marksOf(board(views), ctx({ me: null })).map((mark) => mark.seat)).toEqual([0, 1]);
  });

  it("shows nothing for a card this table does not draw, and never rings a hand card of a closed hand", () => {
    expect(marksOf(board({ 1: view({ l: "c:i77" }) }), ctx())).toEqual([]);
    expect(marksOf(board({ 1: view({ l: "c:i3" }) }), ctx())).toEqual([]);
  });
});

describe("a card in a hand", () => {
  it("is a tag with no card named while Open hands is off", () => {
    expect(marksOf(board({ 1: view({ p: "h" }) }), ctx())).toEqual([{ kind: "tag", key: "1:tag", seat: 1, label: "Gimli · a card in hand", box: { x: 331.5, y: 366, w: 137, h: 22 } }]);
  });

  it("is a tag also when the room named the card but Open hands is off here", () => {
    expect(marksOf(board({ 1: view({ l: "h:i3" }) }), ctx()).map((mark) => mark.kind)).toEqual(["tag"]);
  });

  it("is a ring on the card the table draws while Open hands is on, and a tag when it does not draw it", () => {
    const open = ctx({ openHands: true, slots: [slot("i3", { zone: "hand" })].map((one) => ({ ...one, zone: "play" }) as CardSlot) });
    expect(marksOf(board({ 1: view({ l: "h:i3" }) }), open).map((mark) => mark.kind)).toEqual(["ring"]);
    expect(marksOf(board({ 1: view({ l: "h:i9" }) }), open).map((mark) => mark.kind)).toEqual(["tag"]);
  });
});

describe("a drag", () => {
  it("is a ghost at the point, the size of the card, with the card's type", () => {
    const [mark] = marksOf(board({ 1: view({ d: { at: "c:i1", x: 0.5, y: 0.25 } }) }), ctx());
    expect(mark).toMatchObject({ kind: "ghost", key: "1:ghost", seat: 1, x: 400, y: 100, w: 50, h: 70, label: "Gimli moves an ally" });
    expect(boxOf(mark)).toMatchObject({ w: 124, h: 22 });
  });

  it("says only a card for a card of a closed hand", () => {
    const [mark] = marksOf(board({ 1: view({ d: { at: "h", x: 0.1, y: 0.1 } }) }), ctx());
    expect(mark).toMatchObject({ kind: "ghost", label: "Gimli moves a card", w: 50, h: 70 });
  });
});

describe("a Point at a place", () => {
  const spots = [{ spot: "staging" as const, rect: { x: 10, y: 60, w: 300, h: 80 } }, { spot: "deck:1" as const, rect: { x: 700, y: 300, w: 50, h: 70 } }];

  it("rings the place and names it with the reader's words", () => {
    const [mark] = marksOf(board({}, { 1: { at: "staging", count: 2 } }), ctx({ spots }));
    expect(mark).toMatchObject({ kind: "spot", key: "1:spot:staging:2", seat: 1, rect: spots[0]?.rect, label: "Gimli points at the staging area", point: 2 });
    expect(meets(boxOf(mark), spots[0]?.rect as Rect)).toBe(false);
  });

  it("says whose a seat's own place is: the reader's is yours, the other's carries the name", () => {
    const [mine] = marksOf(board({}, { 1: { at: "deck:0", count: 1 } }), ctx({ spots: [{ spot: "deck:0", rect: { x: 0, y: 0, w: 5, h: 5 } }] }));
    expect(mine).toMatchObject({ label: "Gimli points at your deck" });
    const [theirs] = marksOf(board({}, { 1: { at: "deck:1", count: 1 } }), ctx({ spots }));
    expect(theirs).toMatchObject({ label: "Gimli points at Gimli's deck" });
    const [watcher] = marksOf(board({}, { 1: { at: "deck:0", count: 1 } }), ctx({ me: null, spots: [{ spot: "deck:0", rect: { x: 0, y: 0, w: 5, h: 5 } }] }));
    expect(watcher).toMatchObject({ label: "Gimli points at Aragorn's deck" });
  });

  it("shows nothing for a place this table does not draw", () => {
    expect(marksOf(board({}, { 1: { at: "quest", count: 1 } }), ctx({ spots }))).toEqual([]);
  });

  it("puts the chip below the place when a word of the canvas is above it", () => {
    const [mark] = marksOf(board({}, { 1: { at: "staging", count: 1 } }), ctx({ spots, words: [{ x: 10, y: 30, w: 300, h: 22 }] }));
    expect(mark).toMatchObject({ kind: "spot" });
    expect(boxOf(mark).y).toBeGreaterThan(140);
  });
});

describe("the armed button", () => {
  it("is a sign that says what the other seat is about to do", () => {
    expect(marksOf(board({}, {}, { 1: "pass" }), ctx())).toMatchObject([{ kind: "armed", key: "1:armed:pass", seat: 1, label: "Gimli is about to pass" }]);
    expect(marksOf(board({}, {}, { 1: "act" }), ctx())).toMatchObject([{ kind: "armed", key: "1:armed:act", seat: 1, label: "Gimli is about to act" }]);
  });

  it("stands at the canvas's right edge above the foot, and clear of the cards in its way", () => {
    const [free] = marksOf(board({}, {}, { 1: "act" }), ctx());
    expect(boxOf(free).x + boxOf(free).w).toBe(796);
    const low = [slot("z", { x: 700, y: 290, w: 90, h: 80 })];
    const [raised] = marksOf(board({}, {}, { 1: "act" }), ctx({ slots: low }));
    expect(meets(boxOf(raised), { x: 700, y: 290, w: 90, h: 80 })).toBe(false);
  });

  it("changes its key when the button changes, so a screen reader hears the change", () => {
    const keys = (what: "pass" | "act") => marksOf(board({}, {}, { 1: what }), ctx()).map((mark) => mark.key);
    expect(keys("pass")).not.toEqual(keys("act"));
  });

  it("is not shown for this player's own seat", () => {
    expect(marksOf(board({}, {}, { 0: "pass" }), ctx())).toEqual([]);
  });
});

describe("this player's own Point", () => {
  it("shows as the other player's does while it is the echo, with 'You point' in the chip", () => {
    const [card] = marksOf(board({}), ctx({ echo: { at: "c:i1", count: 1 } }));
    expect(card).toMatchObject({ kind: "ring", seat: 0, why: "point", label: "You point here", point: 1 });
    const spots = [{ spot: "deck:0" as const, rect: { x: 700, y: 300, w: 50, h: 70 } }];
    const [place] = marksOf(board({}), ctx({ spots, echo: { at: "deck:0", count: 2 } }));
    expect(place).toMatchObject({ kind: "spot", seat: 0, label: "You point at your deck", point: 2 });
  });

  it("is not shown without an echo, and never to a spectator", () => {
    expect(marksOf(board({}), ctx({ echo: null }))).toEqual([]);
    expect(marksOf(board({}), ctx({ me: null, echo: { at: "c:i1", count: 1 } }))).toEqual([]);
  });
});

describe("a phrase on a card", () => {
  const said = { at: "c:i1", count: 1, say: "canDefend" as const };

  it("rings the card as a Point does, with the sender's name and the phrase's words, and keeps the phrase on the mark", () => {
    const [mark] = marksOf(board({}, { 1: said }), ctx());
    expect(mark).toMatchObject({ kind: "ring", label: "Gimli: I can defend this", point: 1, why: "point", say: "canDefend", card: "i1" });
  });

  it("keeps its chip off the cards and the words a Point's chip keeps off", () => {
    const words = [{ x: 0, y: 90, w: 140, h: 18 }];
    const [mark] = marksOf(board({}, { 1: said }), ctx({ words }));
    expect(meets(targetOf(boxOf(mark)), words[0] as Rect)).toBe(false);
    for (const one of slots.filter((each) => each.zone !== "hand" && each.id !== "i1")) expect(meets(targetOf(boxOf(mark)), one)).toBe(false);
  });

  it("shows this player their own as a chip that says You, for the echo's moment", () => {
    const [mark] = marksOf(board({}), ctx({ echo: { at: "c:i1", count: 1, say: "takeEnemy" } }));
    expect(mark).toMatchObject({ kind: "ring", label: "You: I take this enemy", seat: 0 });
  });

  it("is shown to a spectator for both seats, and a phrase on a card this table does not draw shows nothing", () => {
    expect(marksOf(board({}, { 0: { at: "c:i2", count: 1, say: "needHelp" }, 1: said }), ctx({ me: null })).map((mark) => (mark as { label: string }).label)).toEqual(["Aragorn: I need help here", "Gimli: I can defend this"]);
    expect(marksOf(board({}, { 1: { at: "c:gone", count: 1, say: "needHelp" } }), ctx())).toEqual([]);
  });
});
