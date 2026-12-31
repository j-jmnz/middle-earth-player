// The mouse's page events over the table (hand-events.ts), driven with the table's real layout (test/harness/web/hand-layout.ts) in a node with a fake window and canvas:
// the hover lifts one card in place, the grace and the leaving of the canvas lower it, a click on the lifted card taps it and leaves the lift to the table's answer, a
// press over a row goes to the table, a wheel step holds, a right click lowers the card and opens it, the drop gives the cursor back, and unbinding removes all.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { arrowStep, bindHandEvents, type HandEvents } from "./hand-events.ts";
import type { Press } from "./hand-drag.ts";
import { GRACE_MS } from "./hand-pointer.ts";
import { hoverCard, mouseHand, type Stepped } from "./hand-hover.ts";
import { createRig } from "./hand-rig.ts";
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

// The hand as the hook keeps it: the shared values, the refs, and the actions that lower and lift it.
function rig(layout: TableLayout) {
  const canvas = new FakeCanvas({ width: layout.width, height: layout.height });
  const value = <T>(initial: T) => {
    let now = initial;
    return { get: () => now, set: (next: T) => void (now = next) };
  };
  const state = { live: value(false), index: value(-1), held: value(false), rest: value(0) };
  const mouse = { current: mouseHand(layout, { width: layout.width, height: layout.height, bottom: 0 }) };
  const calls = { tap: [] as string[], preview: [] as string[], close: 0 };
  const events: HandEvents = {
    layout,
    asked: [],
    hand: mouse,
    here: { width: layout.width, height: layout.height },
    draggable: [],
    rig: createRig(GRACE_MS),
    ...state,
    stepped: { current: null as Stepped | null },
    pointer: { current: null },
    pressed: { current: null as Press | null },
    grab: { current: null },
    tapped: { current: null },
    lastPress: { current: "" },
    touch: { current: null },
    close: () => {
      events.rig.grace.cancel();
      events.stepped.current = null;
      calls.close += 1;
      state.index.set(-1);
    },
    lifting: (next) => state.index.set(next),
    onTap: (id) => void calls.tap.push(id),
    onPreview: (id) => void calls.preview.push(id),
  };
  const unbind = bindHandEvents(events);
  const at = (x: number, y: number, extra: Record<string, unknown> = {}) => ({ target: canvas, clientX: x, clientY: y, ...extra });
  return { events, state, canvas, mouse, calls, unbind, at };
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

const up = (h: ReturnType<typeof rig>) => h.state.index.get() >= 0;
const place = (h: ReturnType<typeof rig>, card = h.state.index.get()) => h.mouse.current.places[card] as Rect;
const wheel = (h: ReturnType<typeof rig>, x: number, y: number) => fire("wheel", h.at(x, y, { deltaX: 0, deltaY: 100, deltaMode: 0, ctrlKey: false }));

describe("the hover", () => {
  it("lifts the resting card under the pointer, passes card to card along the hand, and shows the pointer cursor", () => {
    const h = rig(layout);
    for (const card of [3, 1, 4]) {
      const p = onResting(card);
      fire("pointermove", h.at(p.x, p.y));
      expect(h.state.index.get()).toBe(card);
    }
    expect(h.canvas.style.cursor).toBe("pointer");
    h.unbind();
  });

  it("lowers the card after the grace when the pointer is over a row above it, and not when it comes back", () => {
    const h = rig(layout);
    const p = onResting(2);
    fire("pointermove", h.at(p.x, p.y));
    const above = 10;
    fire("pointermove", h.at(p.x, above));
    vi.advanceTimersByTime(GRACE_MS - 1);
    expect(up(h)).toBe(true);
    fire("pointermove", h.at(p.x, p.y));
    vi.advanceTimersByTime(GRACE_MS * 2);
    expect(up(h)).toBe(true);
    fire("pointermove", h.at(p.x, above));
    vi.advanceTimersByTime(GRACE_MS);
    expect(up(h)).toBe(false);
    h.unbind();
  });

  it("keeps the card while the pointer is on its upper part, above the hand's zone", () => {
    const h = rig(layout);
    const p = onResting(2);
    fire("pointermove", h.at(p.x, p.y));
    const rect = place(h);
    expect(rect.y + 4).toBeLessThan(layout.zones.hand.y);
    fire("pointermove", h.at(rect.x + rect.w / 2, rect.y + 4));
    vi.advanceTimersByTime(GRACE_MS * 2);
    expect(h.state.index.get()).toBe(2);
    h.unbind();
  });

  it("lifts nothing for a pointer above the resting hand", () => {
    const h = rig(layout);
    fire("pointermove", h.at(onResting(2).x, layout.zones.hand.y - 30));
    expect(up(h)).toBe(false);
    h.unbind();
  });

  it("lowers the card at once when the pointer is over something that is not the canvas, or a spotlight plays", () => {
    const h = rig(layout);
    const p = onResting(2);
    fire("pointermove", h.at(p.x, p.y));
    fire("pointermove", { target: { sheet: true }, clientX: p.x, clientY: p.y });
    expect(up(h)).toBe(false);
    fire("pointermove", h.at(p.x, p.y));
    expect(up(h)).toBe(true);
    h.state.live.set(true);
    fire("pointermove", h.at(p.x, p.y));
    expect(up(h)).toBe(false);
    h.unbind();
  });

  it("lowers the card when a sheet slides over the canvas under a still pointer (the canvas's pointerout to another element), and not for a move between canvases", () => {
    const h = rig(layout);
    const p = onResting(2);
    fire("pointermove", h.at(p.x, p.y));
    fire("pointerout", { target: h.canvas, relatedTarget: new FakeCanvas({ width: 1, height: 1 }) });
    expect(up(h)).toBe(true);
    fire("pointerout", { target: h.canvas, relatedTarget: { sheet: true } });
    expect(up(h)).toBe(false);
    h.unbind();
  });

  it("does not lift for a finger's move, or while a button is down", () => {
    const h = rig(layout);
    const p = onResting(2);
    fire("pointermove", h.at(p.x, p.y, { pointerType: "touch" }));
    fire("pointermove", h.at(p.x, p.y, { buttons: 1 }));
    expect(up(h)).toBe(false);
    h.unbind();
  });

  it.each([
    [6, 1280, 717],
    [12, 1280, 717],
    [1, 1280, 717],
    [5, 1920, 1000],
  ])("keeps every point that lifts a card lifting it: %i cards at %i by %i", (count, width, height) => {
    const tall = restingHand(count, width, height);
    const h = rig(tall);
    let lifted = 0;
    for (let y = height - 1; y > height - 0.25 * height; y -= 3) {
      for (let x = 0; x < width; x += 3) {
        h.events.close();
        h.events.held.set(false);
        if (hoverCard(h.mouse.current, x, y) < 0) continue;
        fire("pointermove", h.at(x, y));
        const card = h.state.index.get();
        fire("pointermove", h.at(x, y));
        vi.advanceTimersByTime(GRACE_MS);
        if (card < 0 || h.state.index.get() !== card) expect.fail(`${x},${y}: ${card} then ${h.state.index.get()}`);
        lifted += 1;
      }
    }
    expect(lifted).toBeGreaterThan(100);
    h.unbind();
  });
});

describe("the wheel", () => {
  it("steps the lift, holds it over a small move, and hands it on once the pointer is on another card", () => {
    const h = rig(layout);
    const p = onResting(1);
    fire("pointermove", h.at(p.x, p.y));
    wheel(h, p.x, p.y);
    wheel(h, p.x, p.y);
    expect(h.state.index.get()).toBe(3);
    fire("pointermove", h.at(p.x + 1, p.y));
    vi.advanceTimersByTime(GRACE_MS * 2);
    expect(h.state.index.get()).toBe(3);
    const q = onResting(0);
    fire("pointermove", h.at(q.x, q.y));
    expect(h.state.index.get()).toBe(0);
    h.unbind();
  });

  it("holds after a step from the upper part of the lifted card, and lowers once the pointer leaves it", () => {
    const h = rig(layout);
    const p = onResting(2);
    fire("pointermove", h.at(p.x, p.y));
    const rect = place(h);
    const at = { x: rect.x + rect.w / 2, y: rect.y + 4 };
    fire("pointermove", h.at(at.x, at.y));
    wheel(h, at.x, at.y);
    fire("pointermove", h.at(at.x + 1, at.y));
    vi.advanceTimersByTime(GRACE_MS * 2);
    expect(h.state.index.get()).toBe(3);
    fire("pointermove", h.at(at.x, 10));
    vi.advanceTimersByTime(GRACE_MS);
    expect(up(h)).toBe(false);
    h.unbind();
  });

  it("clicks the card stepped to from where the pointer stayed", () => {
    const h = rig(layout);
    const p = onResting(1);
    fire("pointermove", h.at(p.x, p.y));
    wheel(h, p.x, p.y);
    fire("pointerdown", h.at(p.x, p.y));
    fire("pointerup", h.at(p.x, p.y));
    expect(h.calls.tap).toEqual([h.mouse.current.ids[2]]);
    h.unbind();
  });
});

describe("an arrow key's step", () => {
  it("takes over a hand a press held down, so the pointer moves the lift again", () => {
    const h = rig(layout);
    const p = onResting(2);
    // A press with no card lifted holds the hover down.
    fire("pointerdown", h.at(p.x, p.y));
    fire("pointerup", h.at(p.x, p.y));
    fire("pointermove", h.at(p.x, p.y));
    expect(h.state.held.get()).toBe(true);
    expect(up(h)).toBe(false);
    arrowStep(h.events, "next");
    expect(h.state.index.get()).toBe(0);
    const q = onResting(3);
    fire("pointermove", h.at(q.x, q.y));
    expect(h.state.index.get()).toBe(3);
    h.unbind();
  });
});

describe("a click and a press", () => {
  const open = () => {
    const h = rig(layout);
    const p = onResting(2);
    fire("pointermove", h.at(p.x, p.y));
    return { h, point: p, id: h.mouse.current.ids[2] as string };
  };

  it("taps the lifted card and leaves the lift to what the table answers (an in-hand pick leaves it up)", () => {
    const { h, point, id } = open();
    fire("pointerdown", h.at(point.x, point.y));
    expect(h.events.pressed.current?.id).toBe(id);
    fire("pointerup", h.at(point.x, point.y));
    expect(h.calls.tap).toEqual([id]);
    expect(h.events.tapped.current?.id).toBe(id);
    expect(up(h)).toBe(true);
    expect(h.state.held.get()).toBe(false);
    h.unbind();
  });

  it("hands a press that moves past the slop to the phone's drag, lowers the card and holds the hover down", () => {
    const { h, point } = open();
    const off = { x: point.x, y: place(h).y - 30 };
    fire("pointerdown", h.at(point.x, point.y));
    fire("pointermove", h.at(off.x, off.y));
    expect(up(h)).toBe(false);
    expect(h.state.held.get()).toBe(true);
    expect(h.canvas.sent.length).toBe(3);
    expect(h.canvas.style.cursor).toBe("grabbing");
    fire("pointerup", h.at(off.x, off.y));
    expect(h.calls.tap).toEqual([]);
    expect(h.canvas.style.cursor).not.toBe("grabbing");
    h.unbind();
  });

  it("takes a click on the upper part of the lifted card, above the hand's zone, as that card's", () => {
    const { h, id } = open();
    const rect = place(h);
    const above = h.at(rect.x + rect.w / 2, rect.y + 4);
    expect(rect.y + 4).toBeLessThan(layout.zones.hand.y);
    const prevented = fire("pointerdown", above);
    expect(prevented.stopped).toBe(true);
    expect(h.events.pressed.current?.id).toBe(id);
    fire("pointerup", above);
    expect(h.calls.tap).toEqual([id]);
    h.unbind();
  });

  // An attachment's drag drops on any character under the pointer, the ones a lifted card covers included, so a slip must not start one.
  it("takes a press that slips past the slop and stays on the card as its click, not a drop, even where the card may be dragged", () => {
    const { h, id } = open();
    h.events.draggable = [id];
    const rect = place(h);
    const from = { x: rect.x + rect.w / 2, y: rect.y + 10 };
    fire("pointerdown", h.at(from.x, from.y));
    fire("pointermove", h.at(from.x + 25, from.y + 20, { buttons: 1 }));
    fire("pointerup", h.at(from.x + 25, from.y + 20));
    expect(h.canvas.sent).toEqual([]);
    expect(up(h)).toBe(true);
    expect(h.calls.tap).toEqual([id]);
    h.unbind();
  });

  it("sends a press over a row of the table, off the lifted card, to the table: the card lowers and none is tapped", () => {
    const { h } = open();
    const rect = place(h);
    const above = h.at(rect.x + rect.w / 2, rect.y - 4);
    const prevented = fire("pointerdown", above);
    expect(prevented.default).toBe(false);
    expect(h.events.pressed.current).toBeNull();
    expect(up(h)).toBe(false);
    fire("pointerup", above);
    expect(h.calls.tap).toEqual([]);
    h.unbind();
  });
});

describe("a right click", () => {
  it("lowers the lifted card and opens it, from its resting place and from its upper part", () => {
    for (const upper of [false, true]) {
      const h = rig(layout);
      const p = onResting(2);
      fire("pointermove", h.at(p.x, p.y));
      const rect = place(h);
      const at = upper ? { x: rect.x + rect.w / 2, y: rect.y + 4 } : p;
      const prevented = fire("contextmenu", h.at(at.x, at.y));
      expect(prevented.default).toBe(true);
      expect(up(h)).toBe(false);
      expect(h.calls.preview).toEqual([h.mouse.current.ids[2]]);
      h.unbind();
    }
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
