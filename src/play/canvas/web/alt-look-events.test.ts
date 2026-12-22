// The Alt look's page events (web/alt-look-events.ts), driven with the table's real hand layout plus table cards in a node with a fake window and canvas, as hand-events.test.ts is:
// Alt down before or after the pointer reaches a card, a move across cards and off them, a risen hand card, every ending (Alt up, blur, the page hiding, the pointer leaving
// the canvas, a press, a right click, a spotlight, the shortcuts off, a finger), the bounds less the command column, the gap between two cards, a rebind after a press, and the removal of every listener.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { anchorSpread, restingStrip } from "./hand-anchor.ts";
import { underPointer } from "./hand-pointer.ts";
import { liftedRect } from "../hand-hover.ts";
import { bindAltLookEvents, boundsOf, endAltLook, GAP_MS, HOVER_MS, newAltLookState, type AltLookEvents } from "./alt-look-events.ts";
import { sameAltLook, type AltLookRequest } from "./alt-look-store.ts";
import { spreadLayout, type Spread } from "../hand-scrub.ts";
import { restingHand, restingPoints } from "../../../../test/harness/web/hand-layout.ts";
import type { CardSlot, Rect, TableLayout } from "../../layout/layout.ts";

type Listener = (event: unknown) => void;

class FakeCanvas {
  size: { width: number; height: number };
  constructor(size: { width: number; height: number }) {
    this.size = size;
  }
  getBoundingClientRect() {
    return { left: 100, top: 50, ...this.size };
  }
}

const listeners = new Map<string, Set<Listener>>();
const fire = (type: string, event: Record<string, unknown>) => {
  const full = { type, isTrusted: true, buttons: 0, pointerType: "mouse", relatedTarget: null, altKey: false, ...event };
  listeners.get(type)?.forEach((listener) => listener(full));
};
const count = () => [...listeners.values()].reduce((sum, set) => sum + set.size, 0);

const slot = (extra: Partial<CardSlot>): CardSlot => ({ id: "x", code: "01001", zone: "play", kind: "card", exhausted: false, faceDown: false, landscape: false, resources: 0, damage: 0, progress: 0, tilt: 0, count: 0, committed: false, x: 0, y: 0, w: 90, h: 126, ...extra });

const base = restingHand(5, 1280);
// Table cards over the hand's layout: two heroes, a pile, a facedown card and a card that lies under a location.
const table: CardSlot[] = [
  slot({ id: "hero1", code: "01001", x: 300, y: 100 }),
  slot({ id: "hero2", code: "01002", picture: "01002.B", x: 500, y: 100 }),
  slot({ id: "pile", kind: "pile", count: 4, x: 700, y: 100 }),
  slot({ id: "back", faceDown: true, x: 900, y: 100 }),
  slot({ id: "quest", code: "01003", landscape: true, x: 100, y: 300, w: 126, h: 90 }),
];
const layout: TableLayout = { ...base, slots: [...base.slots, ...table] };
const hand = layout.slots.filter((candidate) => candidate.zone === "hand" && candidate.kind === "card") as CardSlot[];

function rig(over: Partial<AltLookEvents> = {}) {
  const spread: Spread = anchorSpread(spreadLayout(layout, { width: layout.width, height: layout.height, bottom: 0 }), layout);
  const canvas = new FakeCanvas({ width: layout.width, height: layout.height });
  const aimed = { current: restingStrip(spread, layout) };
  const shown: (AltLookRequest | null)[] = [];
  const flags = { open: false, index: -1, live: false, shortcuts: true, hover: false };
  const state = newAltLookState();
  const events: AltLookEvents = {
    layout,
    aimed,
    here: { width: layout.width, height: layout.height },
    open: () => flags.open,
    index: () => flags.index,
    live: () => flags.live,
    touch: { current: null },
    shortcuts: () => flags.shortcuts,
    hover: () => flags.hover,
    state,
    show: (request) => void shown.push(request),
    elementAt: () => canvas,
    viewport: () => ({ width: 2000, height: 1000 }),
    commandLeft: () => null,
    ...over,
  };
  const unbind = bindAltLookEvents(events);
  const now = () => shown.at(-1) ?? null;
  const at = (x: number, y: number, extra: Record<string, unknown> = {}) => ({ target: canvas, clientX: x + 100, clientY: y + 50, ...extra });
  return { events, canvas, aimed, flags, shown, state, unbind, now, at };
}

beforeEach(() => {
  vi.useFakeTimers();
  listeners.clear();
  vi.stubGlobal("HTMLCanvasElement", FakeCanvas);
  vi.stubGlobal("document", { hidden: false });
  vi.stubGlobal("window", {
    addEventListener: (type: string, listener: Listener) => void (listeners.get(type) ?? listeners.set(type, new Set()).get(type))?.add(listener),
    removeEventListener: (type: string, listener: Listener) => void listeners.get(type)?.delete(listener),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const onHero1 = { x: 340, y: 160 };
const onHero2 = { x: 540, y: 160 };

describe("holding Alt", () => {
  it("shows the card under a pointer that was there first, and puts it back when Alt is let go", () => {
    const h = rig();
    fire("pointermove", h.at(onHero1.x, onHero1.y));
    expect(h.now()).toBeNull();
    fire("keydown", { key: "Alt", altKey: true });
    expect(h.now()).toMatchObject({ id: "hero1", picture: "01001", landscape: false });
    fire("keyup", { key: "Alt" });
    expect(h.now()).toBeNull();
    expect(h.state.held).toBe(false);
    h.unbind();
  });

  it("shows it when Alt went down before the pointer reached the card, riding on the move's own Alt state", () => {
    const h = rig();
    fire("keydown", { key: "Alt", altKey: true });
    fire("pointermove", h.at(onHero1.x, onHero1.y));
    expect(h.now()).toBeNull();
    fire("pointermove", h.at(onHero1.x, onHero1.y, { altKey: true }));
    expect(h.now()?.id).toBe("hero1");
    h.unbind();
  });

  it("puts the anchor in the page's points, the bounds as the canvas's box cut to the window, and the pointer", () => {
    const h = rig({ viewport: () => ({ width: 1200, height: 1000 }) });
    fire("pointermove", h.at(onHero1.x, onHero1.y, { altKey: true }));
    expect(h.now()).toMatchObject({ anchor: { x: 400, y: 150, w: 90, h: 126 }, bounds: { x: 100, y: 50, w: 1100, h: layout.height }, pointer: { x: 440, y: 210 } });
    h.unbind();
  });

  it("keeps the bounds to the left of the command column, which draws over the canvas's right edge", () => {
    const h = rig({ commandLeft: () => 900 });
    fire("pointermove", h.at(onHero1.x, onHero1.y, { altKey: true }));
    expect(h.now()?.bounds).toMatchObject({ x: 100, y: 50, w: 800 });
    h.unbind();
    expect(boundsOf({ left: 100, top: 50, width: 1000, height: 500 }, { width: 1200, height: 400 }, 700)).toEqual({ x: 100, y: 50, w: 600, h: 350 });
    expect(boundsOf({ left: -20, top: 0, width: 300, height: 100 }, { width: 1200, height: 400 }, 50)).toEqual({ x: 0, y: 0, w: 50, h: 100 });
    expect(boundsOf({ left: 0, top: 0, width: 300, height: 100 }, { width: 1200, height: 400 }, null).w).toBe(300);
  });

  it("follows the pointer to another card, shows a sideways card as one and the picture a card lies on, and hides it off every card", () => {
    const h = rig();
    fire("keydown", { key: "Alt", altKey: true });
    fire("pointermove", h.at(onHero1.x, onHero1.y, { altKey: true }));
    fire("pointermove", h.at(onHero2.x, onHero2.y, { altKey: true }));
    expect(h.now()).toMatchObject({ id: "hero2", picture: "01002.B" });
    fire("pointermove", h.at(150, 340, { altKey: true }));
    expect(h.now()).toMatchObject({ id: "quest", landscape: true });
    fire("pointermove", h.at(620, 40, { altKey: true }));
    vi.advanceTimersByTime(GAP_MS);
    expect(h.now()).toBeNull();
    h.unbind();
  });

  it("keeps the last card through the gap between two cards for a short grace, and goes after it", () => {
    const h = rig();
    fire("keydown", { key: "Alt", altKey: true });
    fire("pointermove", h.at(onHero1.x, onHero1.y, { altKey: true }));
    const shownBefore = h.shown.length;
    fire("pointermove", h.at(495, 160, { altKey: true }));
    vi.advanceTimersByTime(GAP_MS - 1);
    expect(h.now()?.id).toBe("hero1");
    // The next card comes in time: it replaces the first at once and nothing is put back between.
    fire("pointermove", h.at(onHero2.x, onHero2.y, { altKey: true }));
    vi.advanceTimersByTime(GAP_MS * 2);
    expect(h.now()?.id).toBe("hero2");
    expect(h.shown.slice(shownBefore).every((request) => request !== null)).toBe(true);
    fire("pointermove", h.at(495, 160, { altKey: true }));
    vi.advanceTimersByTime(GAP_MS);
    expect(h.now()).toBeNull();
    h.unbind();
  });

  it("puts the look back at once for a true ending while a gap waits, and cancels the gap on a rebind", () => {
    const h = rig();
    fire("keydown", { key: "Alt", altKey: true });
    fire("pointermove", h.at(onHero1.x, onHero1.y, { altKey: true }));
    fire("pointermove", h.at(495, 160, { altKey: true }));
    fire("keyup", { key: "Alt" });
    expect(h.now()).toBeNull();
    fire("keydown", { key: "Alt", altKey: true });
    fire("pointermove", h.at(onHero1.x, onHero1.y, { altKey: true }));
    fire("pointermove", h.at(495, 160, { altKey: true }));
    h.unbind();
    const count = h.shown.length;
    vi.advanceTimersByTime(GAP_MS * 2);
    expect(h.shown.length).toBe(count);
  });

  it("shows nothing over a pile or a facedown card, and nothing over a hero without Alt", () => {
    const h = rig();
    fire("pointermove", h.at(onHero1.x, onHero1.y));
    expect(h.now()).toBeNull();
    fire("pointermove", h.at(740, 160, { altKey: true }));
    expect(h.now()).toBeNull();
    fire("pointermove", h.at(940, 160, { altKey: true }));
    expect(h.now()).toBeNull();
    h.unbind();
  });

  it("shows a resting hand card, and the risen card under the pointer while the hand is open", () => {
    const h = rig();
    const resting = restingPoints(layout, hand[2] as CardSlot)[0] as { x: number; y: number };
    fire("pointermove", h.at(resting.x, resting.y, { altKey: true }));
    expect(h.now()?.id).toBe((hand[2] as CardSlot).id);
    // Open: the card the spread draws under the pointer, which is the lifted one at its own rectangle.
    h.flags.open = true;
    h.flags.index = 1;
    const lifted = h.aimed.current.slots[1] as { x: number; w: number };
    const y = layout.zones.hand.y + 4;
    fire("pointermove", h.at(lifted.x + Math.min(lifted.w, 20) / 2, y, { altKey: true }));
    expect(h.now()?.id).toBe(h.aimed.current.ids[1]);
    h.unbind();
  });

  it("shows the risen card under a pointer above the hand's zone", () => {
    const h = rig();
    h.flags.open = true;
    h.flags.index = 1;
    const rect = liftedRect(h.aimed.current, 1) as Rect;
    expect(rect.y + 4).toBeLessThan(layout.zones.hand.y);
    fire("pointermove", h.at(rect.x + rect.w / 2, rect.y + 4, { altKey: true }));
    expect(h.now()?.id).toBe(h.aimed.current.ids[1]);
    h.unbind();
  });

  it("shows what is under a still pointer when the layout changes under a held Alt, and shows nothing over a card a sheet covers", () => {
    const h = rig();
    fire("pointermove", h.at(onHero1.x, onHero1.y, { altKey: true }));
    h.unbind();
    const again = rig({ state: h.state });
    expect(again.now()?.id).toBe("hero1");
    again.events.elementAt = () => ({ sheet: true });
    fire("keydown", { key: "Alt", altKey: true });
    expect(again.now()).toBeNull();
    again.unbind();
  });
});

describe("what ends it", () => {
  const holding = () => {
    const h = rig();
    fire("keydown", { key: "Alt", altKey: true });
    fire("pointermove", h.at(onHero1.x, onHero1.y, { altKey: true }));
    expect(h.now()?.id).toBe("hero1");
    return h;
  };

  it("ends on the window's blur (Alt+Tab away), the page hiding, and a move that says Alt is up", () => {
    const h = holding();
    fire("blur", {});
    expect(h.now()).toBeNull();
    expect(h.state.held).toBe(false);
    fire("pointermove", h.at(onHero1.x, onHero1.y));
    expect(h.now()).toBeNull();
    fire("keydown", { key: "Alt", altKey: true });
    expect(h.now()?.id).toBe("hero1");
    vi.stubGlobal("document", { hidden: true });
    fire("visibilitychange", {});
    expect(h.now()).toBeNull();
    fire("keydown", { key: "Alt", altKey: true });
    fire("pointermove", h.at(onHero1.x, onHero1.y, { altKey: true }));
    fire("pointermove", h.at(onHero1.x + 2, onHero1.y));
    expect(h.now()).toBeNull();
    h.unbind();
  });

  it("ends when the pointer leaves the canvas for the window or for what covers it, not for a move between canvases", () => {
    const h = holding();
    fire("pointerout", { target: h.canvas, relatedTarget: new FakeCanvas({ width: 1, height: 1 }) });
    expect(h.now()?.id).toBe("hero1");
    fire("pointerout", { target: h.canvas, relatedTarget: { sheet: true } });
    expect(h.now()).toBeNull();
    h.unbind();
    const w = holding();
    fire("pointerout", { target: w.canvas, relatedTarget: null });
    expect(w.now()).toBeNull();
    w.unbind();
  });

  it("ends on a press of any button and a right click, never stopping them, and comes back on the next move while Alt is held", () => {
    const h = holding();
    let stopped = false;
    for (const type of ["pointerdown", "contextmenu"]) {
      fire("keydown", { key: "Alt", altKey: true });
      fire("pointermove", h.at(onHero1.x, onHero1.y, { altKey: true }));
      expect(h.now()?.id).toBe("hero1");
      fire(type, { ...h.at(onHero1.x, onHero1.y, { altKey: true }), button: type === "pointerdown" ? 2 : 0, preventDefault: () => (stopped = true), stopPropagation: () => (stopped = true) });
      expect(h.now()).toBeNull();
    }
    expect(stopped).toBe(false);
    fire("pointermove", h.at(onHero2.x, onHero2.y, { altKey: true }));
    expect(h.now()?.id).toBe("hero2");
    h.unbind();
  });

  it("stays off after a press when the layout rebinds under a held Alt, until a pointer move or a new Alt press", () => {
    const h = holding();
    fire("pointerdown", { ...h.at(onHero1.x, onHero1.y, { altKey: true }), button: 0 });
    expect(h.now()).toBeNull();
    h.unbind();
    const again = rig({ state: h.state });
    expect(again.now()).toBeNull();
    fire("wheel", {});
    expect(again.now()).toBeNull();
    fire("pointermove", again.at(onHero1.x, onHero1.y, { altKey: true }));
    expect(again.now()?.id).toBe("hero1");
    fire("pointerdown", { ...again.at(onHero1.x, onHero1.y, { altKey: true }), button: 0 });
    fire("keydown", { key: "Alt", altKey: true });
    expect(again.now()?.id).toBe("hero1");
    again.unbind();
  });

  it("ends and stays off while a spotlight plays, or the shortcuts are off, and never opens for a finger or with a button down", () => {
    const h = holding();
    h.flags.live = true;
    fire("pointermove", h.at(onHero2.x, onHero2.y, { altKey: true }));
    expect(h.now()).toBeNull();
    h.flags.live = false;
    h.flags.shortcuts = false;
    fire("pointermove", h.at(onHero2.x, onHero2.y, { altKey: true }));
    expect(h.now()).toBeNull();
    h.flags.shortcuts = true;
    fire("pointermove", h.at(onHero2.x, onHero2.y, { altKey: true, pointerType: "touch" }));
    expect(h.now()).toBeNull();
    fire("pointermove", h.at(onHero2.x, onHero2.y, { altKey: true, buttons: 1 }));
    expect(h.now()).toBeNull();
    fire("pointermove", h.at(onHero2.x, onHero2.y, { altKey: true }));
    expect(h.now()?.id).toBe("hero2");
    h.unbind();
  });

  it("ends at once when Shift, Ctrl or Cmd goes down while the look shows, and for a key event that says Alt is up", () => {
    const h = holding();
    for (const key of ["Shift", "Control", "Meta"]) {
      fire("keydown", { key: "Alt", altKey: true });
      fire("pointermove", h.at(onHero1.x, onHero1.y, { altKey: true }));
      expect(h.now()?.id).toBe("hero1");
      fire("keydown", { key, altKey: true, shiftKey: key === "Shift", ctrlKey: key === "Control", metaKey: key === "Meta" });
      expect(h.now()).toBeNull();
      expect(h.state.held).toBe(false);
    }
    fire("keydown", { key: "Alt", altKey: true });
    fire("pointermove", h.at(onHero1.x, onHero1.y, { altKey: true, shiftKey: true }));
    expect(h.now()).toBeNull();
    fire("keydown", { key: "Alt", altKey: true, ctrlKey: true });
    expect(h.now()).toBeNull();
    fire("keydown", { key: "Alt", altKey: true });
    expect(h.now()?.id).toBe("hero1");
    fire("keydown", { key: "a", altKey: false });
    expect(h.now()).toBeNull();
    h.unbind();
  });

  it("ignores a move the page made up", () => {
    const h = rig();
    fire("keydown", { key: "Alt", altKey: true });
    fire("pointermove", h.at(onHero1.x, onHero1.y, { altKey: true, isTrusted: false }));
    expect(h.now()).toBeNull();
    h.unbind();
  });
});

describe("the removal", () => {
  it("removes every listener when the table goes, and endAltLook puts the look back and forgets Alt", () => {
    const h = holding();
    expect(count()).toBeGreaterThan(0);
    h.unbind();
    expect(count()).toBe(0);
    endAltLook(h.state, h.events.show);
    expect(h.now()).toBeNull();
    expect(h.state).toEqual({ held: false, last: null, pressed: false, shown: null });
  });
});

function holding() {
  const h = rig();
  fire("keydown", { key: "Alt", altKey: true });
  fire("pointermove", h.at(onHero1.x, onHero1.y, { altKey: true }));
  return h;
}

describe("sameAltLook", () => {
  it("is true for the same request, and false for another card, rectangle or pointer", () => {
    const a: AltLookRequest = { id: "a", picture: "a", landscape: false, anchor: { x: 1, y: 2, w: 3, h: 4 }, bounds: { x: 0, y: 0, w: 9, h: 9 }, pointer: { x: 1, y: 1 } };
    expect(sameAltLook(a, { ...a, anchor: { ...a.anchor } })).toBe(true);
    expect(sameAltLook(a, null)).toBe(false);
    expect(sameAltLook(null, null)).toBe(true);
    expect(sameAltLook(a, { ...a, id: "b" })).toBe(false);
    // The pointer counts by its half of the bounds only (the place reads nothing else of it).
    expect(sameAltLook(a, { ...a, pointer: { x: 2, y: 5 } })).toBe(true);
    expect(sameAltLook(a, { ...a, pointer: { x: 6, y: 1 } })).toBe(false);
    expect(sameAltLook(a, { ...a, bounds: { ...a.bounds, w: 8 } })).toBe(false);
  });
});

describe("Show the full card set to On hover", () => {
  it("shows a card after the pointer has rested on it for a quarter of a second, with no key, and puts it back when the pointer leaves", () => {
    const h = rig();
    h.flags.hover = true;
    expect(HOVER_MS).toBe(250);
    fire("pointermove", h.at(onHero1.x, onHero1.y));
    vi.advanceTimersByTime(HOVER_MS - 1);
    expect(h.now()).toBeNull();
    vi.advanceTimersByTime(1);
    expect(h.now()?.id).toBe("hero1");
    // A move on the same card keeps it, with no new wait.
    fire("pointermove", h.at(onHero1.x + 5, onHero1.y + 5));
    expect(h.now()?.id).toBe("hero1");
    fire("pointerout", { target: h.canvas, relatedTarget: null });
    expect(h.now()).toBeNull();
    h.unbind();
  });

  it("waits again at another card, and shows nothing for a pointer that passes over cards without resting", () => {
    const h = rig();
    h.flags.hover = true;
    fire("pointermove", h.at(onHero1.x, onHero1.y));
    vi.advanceTimersByTime(HOVER_MS);
    fire("pointermove", h.at(onHero2.x, onHero2.y));
    expect(h.now()).toBeNull();
    vi.advanceTimersByTime(HOVER_MS - 10);
    fire("pointermove", h.at(onHero1.x, onHero1.y));
    vi.advanceTimersByTime(HOVER_MS - 10);
    expect(h.now()).toBeNull();
    vi.advanceTimersByTime(10);
    expect(h.now()?.id).toBe("hero1");
    // Off every card the look goes at once.
    fire("pointermove", h.at(620, 40));
    expect(h.now()).toBeNull();
    h.unbind();
  });

  it("is off on a press, ends at a press and while a spotlight plays, and Alt still shows a card at once", () => {
    const h = rig();
    fire("pointermove", h.at(onHero1.x, onHero1.y));
    vi.advanceTimersByTime(HOVER_MS * 2);
    expect(h.now()).toBeNull();
    h.flags.hover = true;
    fire("pointermove", h.at(onHero1.x, onHero1.y));
    vi.advanceTimersByTime(HOVER_MS);
    expect(h.now()?.id).toBe("hero1");
    fire("pointerdown", { target: h.canvas });
    expect(h.now()).toBeNull();
    fire("pointermove", h.at(onHero2.x, onHero2.y));
    h.flags.live = true;
    fire("pointermove", h.at(onHero2.x, onHero2.y));
    vi.advanceTimersByTime(HOVER_MS * 2);
    expect(h.now()).toBeNull();
    h.flags.live = false;
    fire("pointermove", h.at(onHero2.x, onHero2.y, { altKey: true }));
    expect(h.now()?.id).toBe("hero2");
    h.unbind();
  });

  it("shows nothing over a card of the hand, resting or risen, which the hand lifts itself, while Alt still shows it", () => {
    const h = rig();
    h.flags.hover = true;
    const resting = restingPoints(layout, hand[2] as CardSlot)[0] as { x: number; y: number };
    fire("pointermove", h.at(resting.x, resting.y));
    vi.advanceTimersByTime(HOVER_MS * 2);
    expect(h.now()).toBeNull();
    h.flags.open = true;
    h.flags.index = 1;
    // A point where the risen card is under the pointer and no resting hand slot is, so the risen card alone is what On hover skips.
    const cells = Array.from({ length: 60 * 60 }, (_, at) => ({ x: (at % 60) * (layout.width / 60), y: Math.floor(at / 60) * (layout.height / 60) }));
    const point = cells.find((cell) => {
      const under = underPointer(h.aimed.current, layout.slots, cell.x, cell.y, true, 1);
      return under.risen === 1 && under.slot?.zone !== "hand";
    });
    expect(point).toBeDefined();
    const { x, y } = point ?? { x: 0, y: 0 };
    fire("pointermove", h.at(x, y));
    vi.advanceTimersByTime(HOVER_MS * 2);
    expect(h.now()).toBeNull();
    fire("pointermove", h.at(x, y, { altKey: true }));
    expect(h.now()?.id).toBe(h.aimed.current.ids[1]);
    // Back on a table card, On hover shows it again.
    fire("pointermove", h.at(onHero1.x, onHero1.y));
    vi.advanceTimersByTime(HOVER_MS);
    expect(h.now()?.id).toBe("hero1");
    h.unbind();
  });

  it("works with the keyboard shortcuts off, which turn the Alt look off", () => {
    const h = rig();
    h.flags.hover = true;
    h.flags.shortcuts = false;
    fire("pointermove", h.at(onHero1.x, onHero1.y, { altKey: true }));
    expect(h.now()).toBeNull();
    vi.advanceTimersByTime(HOVER_MS);
    expect(h.now()?.id).toBe("hero1");
    h.unbind();
  });
});
