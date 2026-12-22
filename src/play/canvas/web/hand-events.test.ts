// The mouse's page events over the table (hand-events.ts), driven with the table's real layout and spread (test/harness/web/hand-layout.ts) in a node with a fake window and
// canvas: the hover opens the hand and slides the spread once, the grace and the leaving of the canvas lower it, a click on a risen card taps it and leaves the hand to
// the table's answer, a press over a row goes to the table, a right click lowers the hand and opens the card, the drop gives the cursor back, and unbinding removes all.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { anchorSpread, restingStrip, shiftSpread } from "./hand-anchor.ts";
import { bindHandEvents, type HandEvents } from "./hand-events.ts";
import type { Press } from "./hand-drag.ts";
import { GRACE_MS } from "./hand-pointer.ts";
import { HOLD_MARGIN, liftedRect, restingCardAt } from "../hand-hover.ts";
import { createRig } from "./hand-rig.ts";
import { spreadLayout, type Spread } from "../hand-scrub.ts";
import { restingHand, restingPoints } from "../../../../test/harness/web/hand-layout.ts";
import type { CardSlot, Rect, TableLayout } from "../../layout/layout.ts";

type Listener = (event: unknown) => void;

class FakeCanvas {
  style = { cursor: "" };
  sent: { type: string; init: unknown }[] = [];
  size: { width: number; height: number };
  constructor(size: { width: number; height: number }) {
    this.size = size;
  }
  getBoundingClientRect() {
    return { left: 0, top: 0, ...this.size };
  }
  dispatchEvent(event: { type: string; init: unknown }) {
    this.sent.push(event);
    return true;
  }
}

class FakePointerEvent {
  type: string;
  init: unknown;
  constructor(type: string, init: unknown) {
    this.type = type;
    this.init = init;
  }
}

const listeners = new Map<string, Set<Listener>>();
const fire = (type: string, event: Record<string, unknown>) => {
  const prevented = { default: false, stopped: false };
  const full = { type, isTrusted: true, button: 0, buttons: 0, pointerType: "mouse", pointerId: 1, isPrimary: true, relatedTarget: null, preventDefault: () => (prevented.default = true), stopPropagation: () => (prevented.stopped = true), ...event };
  listeners.get(type)?.forEach((listener) => listener(full));
  return prevented;
};

// The hand as the hook keeps it: the shared values, the refs, and the actions that raise, lower and lift it.
function rig(layout: TableLayout) {
  const base: Spread = anchorSpread(spreadLayout(layout, { width: layout.width, height: layout.height, bottom: 0 }), layout);
  const canvas = new FakeCanvas({ width: layout.width, height: layout.height });
  const value = <T>(initial: T) => {
    let now = initial;
    return { get: () => now, set: (next: T) => void (now = next) };
  };
  const state = { live: value(false), open: value(false), index: value(-1), held: value(false), rest: value(0) };
  const aimed = { current: restingStrip(base, layout) };
  const slides: number[] = [];
  const calls = { tap: [] as string[], preview: [] as string[], close: 0 };
  const events: HandEvents = {
    layout,
    base,
    aimed,
    here: { width: layout.width, height: layout.height },
    draggable: [],
    rig: createRig(GRACE_MS),
    ...state,
    pressed: { current: null as Press | null },
    grab: { current: null },
    tapped: { current: null },
    lastPress: { current: "" },
    touch: { current: null },
    close: () => {
      events.rig.grace.cancel();
      calls.close += 1;
      state.open.set(false);
      state.index.set(-1);
    },
    raise: () => state.open.set(true),
    lifting: (next) => state.index.set(next),
    slideTo: (shift) => {
      slides.push(shift);
      aimed.current = restingStrip(shiftSpread(base, shift), layout);
    },
    onTap: (id) => void calls.tap.push(id),
    onPreview: (id) => void calls.preview.push(id),
  };
  const unbind = bindHandEvents(events);
  const at = (x: number, y: number, extra: Record<string, unknown> = {}) => ({ target: canvas, clientX: x, clientY: y, ...extra });
  return { events, state, canvas, aimed, slides, calls, unbind, at, base };
}

const layout = restingHand(5, 1280);
const hand = layout.slots.filter((slot) => slot.zone === "hand" && slot.kind === "card") as CardSlot[];
const onResting = (index: number) => restingPoints(layout, hand[index] as CardSlot)[0] as { x: number; y: number };

beforeEach(() => {
  listeners.clear();
  vi.stubGlobal("HTMLCanvasElement", FakeCanvas);
  vi.stubGlobal("PointerEvent", FakePointerEvent);
  vi.stubGlobal("window", {
    addEventListener: (type: string, listener: Listener) => void (listeners.get(type) ?? listeners.set(type, new Set()).get(type))?.add(listener),
    removeEventListener: (type: string, listener: Listener) => void listeners.get(type)?.delete(listener),
  });
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the hover", () => {
  it("opens the hand on the resting card under the pointer, slides the spread, and shows the pointer cursor", () => {
    const h = rig(layout);
    const p = onResting(3);
    fire("pointermove", h.at(p.x, p.y));
    expect(h.state.open.get()).toBe(true);
    expect(h.state.index.get()).toBeGreaterThanOrEqual(0);
    expect(h.slides).toHaveLength(1);
    expect(h.canvas.style.cursor).toBe("pointer");
    // While it stays open it does not slide again.
    const q = onResting(1);
    fire("pointermove", h.at(q.x, q.y));
    fire("pointermove", h.at(q.x + 3, q.y));
    expect(h.slides).toHaveLength(1);
    h.unbind();
  });

  it("lowers an open hand after the grace when the pointer is over a row above its risen cards, and not when it comes back", () => {
    const h = rig(layout);
    const p = onResting(2);
    fire("pointermove", h.at(p.x, p.y));
    const above = 10;
    fire("pointermove", h.at(p.x, above));
    expect(h.state.open.get()).toBe(true);
    vi.advanceTimersByTime(GRACE_MS - 1);
    expect(h.state.open.get()).toBe(true);
    fire("pointermove", h.at(p.x, p.y));
    vi.advanceTimersByTime(GRACE_MS * 2);
    expect(h.state.open.get()).toBe(true);
    fire("pointermove", h.at(p.x, above));
    vi.advanceTimersByTime(GRACE_MS);
    expect(h.state.open.get()).toBe(false);
    h.unbind();
  });

  it("stays open and keeps the lift on the upper part of the lifted card and in the margin around it, above the hand's zone", () => {
    const h = rig(layout);
    const p = onResting(2);
    fire("pointermove", h.at(p.x, p.y));
    const lifted = h.state.index.get();
    const rect = liftedRect(h.aimed.current, lifted) as Rect;
    expect(rect.y + 4).toBeLessThan(layout.zones.hand.y);
    for (const y of [rect.y + 4, rect.y - HOLD_MARGIN + 2]) {
      fire("pointermove", h.at(rect.x + rect.w / 2, y));
      vi.advanceTimersByTime(GRACE_MS * 2);
      expect(h.state.open.get(), `${y}`).toBe(true);
      expect(h.state.index.get()).toBe(lifted);
    }
    h.unbind();
  });

  it("does not open a resting hand for a pointer above it", () => {
    const h = rig(layout);
    fire("pointermove", h.at(onResting(2).x, layout.zones.hand.y - 30));
    expect(h.state.open.get()).toBe(false);
    h.unbind();
  });

  it("lowers the hand at once when the pointer is over something that is not the canvas, or a spotlight plays", () => {
    const h = rig(layout);
    const p = onResting(2);
    fire("pointermove", h.at(p.x, p.y));
    fire("pointermove", { target: { sheet: true }, clientX: p.x, clientY: p.y });
    expect(h.state.open.get()).toBe(false);
    fire("pointermove", h.at(p.x, p.y));
    expect(h.state.open.get()).toBe(true);
    h.state.live.set(true);
    fire("pointermove", h.at(p.x, p.y));
    expect(h.state.open.get()).toBe(false);
    h.unbind();
  });

  it("lowers the hand when a sheet slides over the canvas under a still pointer (the canvas's pointerout to another element), and not for a move between canvases", () => {
    const h = rig(layout);
    const p = onResting(2);
    fire("pointermove", h.at(p.x, p.y));
    fire("pointerout", { target: h.canvas, relatedTarget: new FakeCanvas({ width: 1, height: 1 }) });
    expect(h.state.open.get()).toBe(true);
    fire("pointerout", { target: h.canvas, relatedTarget: { sheet: true } });
    expect(h.state.open.get()).toBe(false);
    h.unbind();
  });

  it("does not open for a finger's move, or while a button is down", () => {
    const h = rig(layout);
    const p = onResting(2);
    fire("pointermove", h.at(p.x, p.y, { pointerType: "touch" }));
    fire("pointermove", h.at(p.x, p.y, { buttons: 1 }));
    expect(h.state.open.get()).toBe(false);
    h.unbind();
  });
});

describe("the wheel and the edges of the hand", () => {
  it("holds the hand after a wheel step while the still pointer stays where the lifted card stood, and lowers it once it leaves", () => {
    const h = rig(layout);
    const p = onResting(2);
    fire("pointermove", h.at(p.x, p.y));
    const rect = liftedRect(h.aimed.current, h.state.index.get()) as Rect;
    const at = { x: rect.x + 4, y: rect.y + 4 };
    fire("pointermove", h.at(at.x, at.y));
    const from = h.state.index.get();
    fire("wheel", h.at(at.x, at.y, { deltaX: 0, deltaY: 100, deltaMode: 0, ctrlKey: false }));
    fire("wheel", h.at(at.x, at.y, { deltaX: 0, deltaY: 100, deltaMode: 0, ctrlKey: false }));
    expect(h.state.index.get()).toBe(from + 2);
    fire("pointermove", h.at(at.x + 1, at.y));
    vi.advanceTimersByTime(GRACE_MS * 2);
    expect(h.state.open.get()).toBe(true);
    expect(h.state.index.get()).toBe(from + 2);
    fire("pointermove", h.at(at.x, 10));
    vi.advanceTimersByTime(GRACE_MS);
    expect(h.state.open.get()).toBe(false);
    h.unbind();
  });

  // The turned end cards of the resting hand reach past its strip and past the risen cards: a point that opens the hand must hold it, or it fans in and out.
  it.each([
    [6, 1280, 717],
    [12, 1280, 717],
    [1, 1280, 717],
    [5, 1920, 1000],
  ])("holds the hand on every point that opens it: %i cards at %i by %i", (count, width, height) => {
    const tall = restingHand(count, width, height);
    const h = rig(tall);
    const base = h.aimed.current;
    let opened = 0;
    for (let y = height - 1; y > height - 0.25 * height; y -= 3) {
      for (let x = 0; x < width; x += 3) {
        h.events.close();
        h.events.slideTo(0);
        h.events.held.set(false);
        if (restingCardAt(base, tall.slots, x, y) < 0) continue;
        fire("pointermove", h.at(x, y));
        expect(h.state.open.get(), `${x},${y}`).toBe(true);
        fire("pointermove", h.at(x, y));
        vi.advanceTimersByTime(GRACE_MS);
        expect(h.state.open.get(), `${x},${y}`).toBe(true);
        opened += 1;
      }
    }
    expect(opened).toBeGreaterThan(100);
    h.unbind();
  });
});

describe("a click and a press", () => {
  const open = () => {
    const h = rig(layout);
    const p = onResting(2);
    fire("pointermove", h.at(p.x, p.y));
    const risen = h.aimed.current;
    const slot = risen.slots[h.state.index.get()] as { x: number; w: number };
    return { h, point: { x: slot.x + Math.min(slot.w, 20) / 2, y: layout.zones.hand.y + 4 }, id: risen.ids[h.state.index.get()] as string };
  };

  it("taps the risen card and leaves the hand to what the table answers (an in-hand pick leaves it risen)", () => {
    const { h, point, id } = open();
    fire("pointerdown", h.at(point.x, point.y));
    expect(h.events.pressed.current?.id).toBe(id);
    fire("pointerup", h.at(point.x, point.y));
    expect(h.calls.tap).toEqual([id]);
    expect(h.events.tapped.current?.id).toBe(id);
    expect(h.state.open.get()).toBe(true);
    expect(h.state.held.get()).toBe(false);
    h.unbind();
  });

  it("hands a press that moves past the slop to the phone's drag, lowers the hand and holds the hover down", () => {
    const { h, point } = open();
    const rect = liftedRect(h.aimed.current, h.state.index.get()) as Rect;
    const off = { x: point.x, y: rect.y - 30 };
    fire("pointerdown", h.at(point.x, point.y));
    fire("pointermove", h.at(off.x, off.y));
    expect(h.state.open.get()).toBe(false);
    expect(h.state.held.get()).toBe(true);
    expect(h.canvas.sent.length).toBe(3);
    expect(h.canvas.style.cursor).toBe("grabbing");
    fire("pointerup", h.at(off.x, off.y));
    expect(h.calls.tap).toEqual([]);
    expect(h.canvas.style.cursor).not.toBe("grabbing");
    h.unbind();
  });

  it("takes a click on the upper part of a risen card, above the hand's zone, as that card's", () => {
    const { h, id } = open();
    const rect = liftedRect(h.aimed.current, h.state.index.get()) as Rect;
    const above = h.at(rect.x + rect.w / 2, rect.y + 4);
    expect(rect.y + 4).toBeLessThan(layout.zones.hand.y);
    const prevented = fire("pointerdown", above);
    expect(prevented.stopped).toBe(true);
    expect(h.events.pressed.current?.id).toBe(id);
    fire("pointerup", above);
    expect(h.calls.tap).toEqual([id]);
    h.unbind();
  });

  // An attachment's drag drops on any character under the pointer, the ones a risen card covers included, so a slip must not start one.
  it("takes a press that slips past the slop and stays on the card as its click, not a drop, even where the card may be dragged", () => {
    const { h, id } = open();
    h.events.draggable = [id];
    const rect = liftedRect(h.aimed.current, h.state.index.get()) as Rect;
    const from = { x: rect.x + rect.w / 2, y: rect.y + 20 };
    fire("pointerdown", h.at(from.x, from.y));
    fire("pointermove", h.at(from.x + 25, from.y + 40, { buttons: 1 }));
    fire("pointerup", h.at(from.x + 25, from.y + 40));
    expect(h.canvas.sent).toEqual([]);
    expect(h.state.open.get()).toBe(true);
    expect(h.calls.tap).toEqual([id]);
    h.unbind();
  });

  it("sends a press over a row of the table, off the risen cards, to the table: the hand closes and no card is tapped", () => {
    const { h } = open();
    const rect = liftedRect(h.aimed.current, h.state.index.get()) as Rect;
    const above = h.at(rect.x + rect.w / 2, rect.y - 4);
    const prevented = fire("pointerdown", above);
    expect(prevented.default).toBe(false);
    expect(h.events.pressed.current).toBeNull();
    expect(h.state.open.get()).toBe(false);
    fire("pointerup", above);
    expect(h.calls.tap).toEqual([]);
    h.unbind();
  });
});

describe("a right click", () => {
  it("lowers the risen hand and opens the card under the pointer", () => {
    const h = rig(layout);
    const p = onResting(2);
    fire("pointermove", h.at(p.x, p.y));
    const risen = h.aimed.current;
    const slot = risen.slots[h.state.index.get()] as { x: number; w: number };
    const id = risen.ids[h.state.index.get()];
    const prevented = fire("contextmenu", h.at(slot.x + Math.min(slot.w, 20) / 2, layout.zones.hand.y + 4));
    expect(prevented.default).toBe(true);
    expect(h.state.open.get()).toBe(false);
    expect(h.calls.preview).toEqual([id]);
    h.unbind();
  });

  it("opens the risen card under a pointer above the hand's zone", () => {
    const h = rig(layout);
    const p = onResting(2);
    fire("pointermove", h.at(p.x, p.y));
    const rect = liftedRect(h.aimed.current, h.state.index.get()) as Rect;
    const id = h.aimed.current.ids[h.state.index.get()];
    expect(rect.y + 4).toBeLessThan(layout.zones.hand.y);
    fire("contextmenu", h.at(rect.x + rect.w / 2, rect.y + 4));
    expect(h.calls.preview).toEqual([id]);
    h.unbind();
  });

  it("does nothing for a spotlight's or a finger's menu", () => {
    const h = rig(layout);
    const p = onResting(2);
    fire("pointermove", h.at(p.x, p.y));
    h.state.live.set(true);
    fire("contextmenu", h.at(p.x, p.y));
    expect(h.calls.preview).toEqual([]);
    h.state.live.set(false);
    fire("contextmenu", h.at(p.x, p.y, { pointerType: "touch" }));
    expect(h.calls.preview).toEqual([]);
    h.unbind();
  });
});

describe("a finger's touch", () => {
  // The browser's mouse events for a touch would land on the preview the tap opened and close it at once (issue #436).
  it("stops the mouse events of a touch that began on the table, and leaves any other touch alone", () => {
    const h = rig(layout);
    const p = onResting(2);
    const ended = (target: unknown, extra: Record<string, unknown> = {}) => fire("touchend", { target, cancelable: true, changedTouches: [{ clientX: p.x, clientY: p.y }], ...extra });
    expect(ended(h.canvas).default).toBe(true);
    expect(ended({}).default).toBe(false);
    expect(ended(new FakeCanvas({ width: 40, height: 40 })).default).toBe(false);
    expect(ended(h.canvas, { cancelable: false }).default).toBe(false);
    expect(ended(h.canvas, { isTrusted: false }).default).toBe(false);
    h.unbind();
  });
});

describe("the cursor and the removal", () => {
  it("gives the cursor back after a drop from grabbing, to what is under the pointer", () => {
    const h = rig(layout);
    h.events.rig.paint(h.canvas, true, true);
    fire("pointerup", h.at(5, 5));
    expect(h.canvas.style.cursor).toBe("default");
    h.events.rig.paint(h.canvas, true, true);
    const p = onResting(2);
    fire("pointercancel", h.at(p.x, p.y));
    expect(h.canvas.style.cursor).toBe("pointer");
    h.unbind();
  });

  it("removes every listener when the table goes", () => {
    const h = rig(layout);
    expect([...listeners.values()].reduce((sum, set) => sum + set.size, 0)).toBe(8);
    h.unbind();
    expect([...listeners.values()].reduce((sum, set) => sum + set.size, 0)).toBe(0);
    expect(h.events.touch.current).toBeNull();
  });
});
