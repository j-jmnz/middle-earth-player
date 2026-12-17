// Live signals in the room (docs/architecture.md, Room server, Signals; docs/plans/online-multiplayer.md, 12): a signal goes to the other live connections only, is never stored or counted in the log, loses a hand card's
// instance while Open hands is off, is dropped over its rate with no answer and closes no socket, and a spectator or a seat outside a game in play sends none.
import { describe, expect, it } from "vitest";

import { MAX_SIGNAL_BYTES, RATES, type ClientMessage, type SignalData } from "../src/campaign/online/protocol/index.ts";
import { Harness, SPEC, startedGame } from "./test-kit.ts";

const view = (patch: Partial<Extract<SignalData, { k: "v" }>> = {}): ClientMessage => ({ type: "signal", n: 0, data: { k: "v", l: null, p: null, o: null, d: null, ...patch } });
const point = (at: string): ClientMessage => ({ type: "signal", n: 0, data: { k: "p", at } });
const spot = (on: Extract<SignalData, { k: "s" }>["on"]): ClientMessage => ({ type: "signal", n: 0, data: { k: "s", on } });
const armed = (what: "pass" | "act" | null): ClientMessage => ({ type: "signal", n: 0, data: { k: "a", what } });
const WATCHED = { ...SPEC, options: { openHands: false, spectators: true } };

function watched() {
  const game = startedGame({ spec: WATCHED });
  const watcher = game.h.client("watcher");
  game.h.connect(watcher, { watch: true });
  return { ...game, watcher };
}

describe("a signal", () => {
  it("goes to the other connections with the sender's seat, stores nothing and keeps no order", () => {
    const { h, alice, bob } = startedGame();
    const before = { log: h.room.log, head: h.room.head };
    h.say(alice, view({ l: "c:i4" }));
    expect(h.last(bob, "signal")).toEqual({ type: "signal", from: 0, n: 0, data: { k: "v", l: "c:i4", p: null, o: null, d: null } });
    expect(h.got(alice, "signal")).toHaveLength(0);
    expect(h.room.log).toBe(before.log);
    expect(h.room.head).toBe(before.head);
  });

  it("asks for no store write and no row write", () => {
    const { h, alice } = startedGame();
    const seen = h.effects.length;
    h.say(alice, view({ p: "c:i4" }));
    const made = h.effects.slice(seen);
    expect(made.filter((effect) => effect.type !== "send")).toEqual([]);
  });

  it("reaches a spectator, who gets the seat that sent it", () => {
    const { h, alice, watcher } = watched();
    h.say(alice, view({ o: "c:i9" }));
    expect(h.last(watcher, "signal")?.from).toBe(0);
  });

  it("is never sent by a spectator", () => {
    const { h, alice, watcher } = watched();
    h.say(watcher, view({ l: "c:i4" }));
    expect(h.refusals(watcher)).toEqual(["spectator"]);
    expect(h.got(alice, "signal")).toHaveLength(0);
  });

  it("is refused before the deal", () => {
    const h = new Harness();
    const alice = h.client("alice");
    h.connect(alice, { open: SPEC });
    h.say(alice, view());
    expect(h.refusals(alice)).toEqual(["not_started"]);
  });

  it("does not reach a spectator the seats removed, nor the seat that sent it", () => {
    const { h, alice, watcher } = watched();
    h.say(alice, { type: "removeSpectator", publicId: watcher.publicId });
    expect(watcher.closed).toBe("unwatched");
    const seen = h.got(watcher, "signal").length;
    h.say(alice, view({ l: "c:i4" }));
    expect(h.got(watcher, "signal")).toHaveLength(seen);
  });

  it("names no card in a hand while Open hands is off, and names it while it is on", () => {
    const closed = startedGame();
    closed.h.say(closed.alice, view({ l: "h:i7", d: { at: "h:i7", x: 0.5, y: 0.25 } }));
    expect(closed.h.last(closed.bob, "signal")?.data).toEqual({ k: "v", l: "h", p: null, o: null, d: { at: "h", x: 0.5, y: 0.25 } });
    closed.h.say(closed.alice, point("h:i7"));
    expect(closed.h.last(closed.bob, "signal")?.data).toEqual({ k: "p", at: "h" });
    const open = startedGame({ spec: { ...SPEC, options: { openHands: true, spectators: false } } });
    open.h.say(open.alice, view({ p: "h:i7" }));
    expect(open.h.last(open.bob, "signal")?.data).toMatchObject({ p: "h:i7" });
  });

  it("keeps a table card's instance", () => {
    const { h, alice, bob } = startedGame();
    h.say(alice, view({ p: "c:i7" }));
    expect(h.last(bob, "signal")?.data).toMatchObject({ p: "c:i7" });
  });

  it("is refused when it is not one of the two shapes, so no free text and no oversize value passes", () => {
    const { h, alice, bob } = startedGame();
    for (const data of [{ x: 1 }, "hello", { k: "v", l: "c:i4" }, { k: "v", l: "c:" + "x".repeat(40), p: null, o: null, d: null }, { k: "p", at: "z:staging" }, { k: "v", l: null, p: null, o: null, d: { at: "c:i1", x: 2, y: 0 } }]) {
      h.sayText(alice, JSON.stringify({ type: "signal", n: 0, data }));
    }
    expect(h.refusals(alice)).toEqual(Array(6).fill("bad_message"));
    expect(h.got(bob, "signal")).toHaveLength(0);
  });

  it("fits the size limit in its largest valid form", () => {
    const place = "c:" + "A".repeat(12);
    const text = JSON.stringify({ type: "signal", n: 4999, data: { k: "v", l: place, p: place, o: place, d: { at: place, x: 0.123456789012345, y: 0.123456789012345 } } });
    expect(new TextEncoder().encode(text).length).toBeLessThan(MAX_SIGNAL_BYTES + 120);
  });
});

describe("the rate of signals", () => {
  it("drops a signal over the rate with no answer and keeps the socket open", () => {
    const { h, alice, bob } = startedGame();
    for (let at = 0; at < RATES.signal.max + 5; at += 1) h.say(alice, view({ l: at % 2 === 0 ? "c:i1" : "c:i2" }));
    expect(h.got(bob, "signal")).toHaveLength(RATES.signal.max);
    expect(h.refusals(alice)).toEqual([]);
    expect(alice.closed).toBeNull();
    h.now += 1000;
    h.say(alice, view({ l: "c:i3" }));
    expect(h.got(bob, "signal")).toHaveLength(RATES.signal.max + 1);
  });

  it("gives Point a smaller rate of its own, and the drop costs no answer", () => {
    const { h, alice, bob } = startedGame();
    for (let at = 0; at < RATES.point.max + 4; at += 1) h.say(alice, point("c:i1"));
    expect(h.got(bob, "signal")).toHaveLength(RATES.point.max);
    expect(h.refusals(alice)).toEqual([]);
    h.now += RATES.point.windowMs;
    h.say(alice, point("c:i2"));
    expect(h.got(bob, "signal")).toHaveLength(RATES.point.max + 1);
  });

  it("passes a Point at a place and the armed button on as they are, and a seat's spectator sees them too", () => {
    const { h, alice, bob, watcher } = watched();
    h.say(alice, spot("engaged:0"));
    h.say(alice, armed("pass"));
    expect(h.last(bob, "signal")?.data).toEqual({ k: "a", what: "pass" });
    expect(h.got(bob, "signal").map((one) => one.data)).toEqual([{ k: "s", on: "engaged:0" }, { k: "a", what: "pass" }]);
    expect(h.got(watcher, "signal")).toHaveLength(2);
    expect(h.got(alice, "signal")).toHaveLength(0);
  });

  it("gives a Point at a place the Point rate, shared with a Point at a card, and drops the rest with no answer", () => {
    const { h, alice, bob } = startedGame();
    h.say(alice, point("c:i1"));
    for (let at = 0; at < RATES.point.max + 4; at += 1) h.say(alice, spot("quest"));
    expect(h.got(bob, "signal")).toHaveLength(RATES.point.max);
    expect(h.refusals(alice)).toEqual([]);
    h.now += RATES.point.windowMs;
    h.say(alice, spot("staging"));
    expect(h.got(bob, "signal")).toHaveLength(RATES.point.max + 1);
  });

  it("keeps the armed button under the signal rate only, and a spectator sends none", () => {
    const { h, alice, bob, watcher } = watched();
    for (let at = 0; at < RATES.point.max + 2; at += 1) h.say(alice, armed(at % 2 === 0 ? "pass" : null));
    expect(h.got(bob, "signal")).toHaveLength(RATES.point.max + 2);
    h.say(watcher, armed("pass"));
    h.say(watcher, spot("quest"));
    expect(h.refusals(watcher)).toEqual(["spectator", "spectator"]);
  });
});
