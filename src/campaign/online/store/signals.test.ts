// The live signals' board and sender (docs/architecture.md, Online session, Signals): the marks of the other seat, dropped on another log number, cleared when the table moves and expired when no update comes; what this seat shows,
// sent on change only, at most ten a second with the newest value last, and not while paused. Virtual time, no store and no socket.
import { describe, expect, it } from "vitest";

import { EMPTY_VIEW, type SignalData, type ViewSignal } from "../protocol/index.ts";

import { ARMED_TTL_MS, createBoard, createSender, NO_MARKS, POINT_EVERY_MS, POINT_TTL_MS, SIGNAL_EVERY_MS, VIEW_TTL_MS } from "./signals.ts";

function clock() {
  let at = 1000;
  const timers: { at: number; run: () => void; live: boolean }[] = [];
  return {
    now: () => at,
    setTimer: (ms: number, run: () => void) => {
      const timer = { at: at + ms, run, live: true };
      timers.push(timer);
      return () => void (timer.live = false);
    },
    advance(ms: number) {
      const until = at + ms;
      for (;;) {
        const next = timers.filter((timer) => timer.live && timer.at <= until).sort((a, b) => a.at - b.at)[0];
        if (!next) break;
        next.live = false;
        at = next.at;
        next.run();
      }
      at = until;
    },
    live: () => timers.filter((timer) => timer.live).length,
  };
}

const view = (patch: Partial<ViewSignal> = {}): ViewSignal => ({ ...EMPTY_VIEW, ...patch });

describe("the board", () => {
  it("holds the other seat's view and tells a listener only when it changed", () => {
    const c = clock();
    const board = createBoard(c);
    let calls = 0;
    board.subscribe(() => (calls += 1));
    board.receive(1, 4, view({ l: "c:i1" }), 4);
    expect(board.getSnapshot().views[1]).toEqual(view({ l: "c:i1" }));
    const held = board.getSnapshot();
    board.receive(1, 4, view({ l: "c:i1" }), 4);
    expect(board.getSnapshot()).toBe(held);
    expect(calls).toBe(1);
    board.receive(1, 4, view({ l: "c:i2" }), 4);
    expect(calls).toBe(2);
  });

  it("drops a signal made on another number than the one applied", () => {
    const board = createBoard(clock());
    board.receive(1, 3, view({ l: "c:i1" }), 4);
    board.receive(1, 5, view({ l: "c:i1" }), 4);
    board.receive(1, 5, { k: "p", at: "c:i1" }, 4);
    expect(board.getSnapshot()).toBe(NO_MARKS);
  });

  it("removes a seat's view when it shows nothing", () => {
    const board = createBoard(clock());
    board.receive(1, 0, view({ p: "c:i1" }), 0);
    board.receive(1, 0, EMPTY_VIEW, 0);
    expect(board.getSnapshot().views).toEqual({});
  });

  it("clears the views when the table moves and keeps a Point until its time", () => {
    const board = createBoard(clock());
    board.receive(1, 0, view({ p: "c:i1" }), 0);
    board.receive(1, 0, { k: "p", at: "c:i2" }, 0);
    board.tableMoved();
    expect(board.getSnapshot().views).toEqual({});
    expect(board.getSnapshot().points[1]).toEqual({ at: "c:i2", count: 1 });
  });

  it("counts each Point of a seat, so the same card pointed at again flashes again", () => {
    const board = createBoard(clock());
    board.receive(0, 0, { k: "p", at: "c:i2" }, 0);
    board.receive(0, 0, { k: "p", at: "c:i2" }, 0);
    expect(board.getSnapshot().points[0]).toEqual({ at: "c:i2", count: 2 });
  });

  it("expires a view when no update comes, and an update moves the time", () => {
    const c = clock();
    const board = createBoard(c);
    board.receive(1, 0, view({ l: "c:i1" }), 0);
    c.advance(VIEW_TTL_MS - 1);
    board.receive(1, 0, view({ l: "c:i1" }), 0);
    c.advance(VIEW_TTL_MS - 1);
    expect(board.getSnapshot().views[1]).toBeDefined();
    c.advance(2);
    expect(board.getSnapshot().views).toEqual({});
    expect(c.live()).toBe(0);
  });

  it("expires a Point, dismisses it on a tap and clears everything when the socket is lost", () => {
    const c = clock();
    const board = createBoard(c);
    board.receive(1, 0, { k: "p", at: "c:i2" }, 0);
    c.advance(POINT_TTL_MS);
    expect(board.getSnapshot().points).toEqual({});
    board.receive(1, 0, { k: "p", at: "c:i2" }, 0);
    board.dismiss(1);
    expect(board.getSnapshot().points).toEqual({});
    board.receive(0, 0, { k: "p", at: "c:i3" }, 0);
    board.receive(0, 0, view({ l: "c:i1" }), 0);
    board.clear();
    expect(board.getSnapshot()).toBe(NO_MARKS);
  });

  it("stops its timer", () => {
    const c = clock();
    const board = createBoard(c);
    board.receive(1, 0, view({ l: "c:i1" }), 0);
    board.stop();
    c.advance(VIEW_TTL_MS * 2);
    expect(board.getSnapshot().views[1]).toBeDefined();
  });
});

describe("a Point at a place and the armed button on the board", () => {
  it("holds a Point at a place as a Point, counted and expired like one", () => {
    const c = clock();
    const board = createBoard(c);
    board.receive(1, 0, { k: "s", on: "staging" }, 0);
    board.receive(1, 0, { k: "s", on: "staging" }, 0);
    expect(board.getSnapshot().points[1]).toEqual({ at: "staging", count: 2 });
    c.advance(POINT_TTL_MS);
    expect(board.getSnapshot().points[1]).toBeUndefined();
  });

  it("holds the armed button until it is cleared, the table moves, a Point-sized time passes or the socket is lost", () => {
    const c = clock();
    const board = createBoard(c);
    board.receive(1, 0, { k: "a", what: "pass" }, 0);
    expect(board.getSnapshot().armed[1]).toBe("pass");
    board.receive(1, 0, { k: "a", what: null }, 0);
    expect(board.getSnapshot().armed[1]).toBeUndefined();
    board.receive(1, 0, { k: "a", what: "act" }, 0);
    board.tableMoved();
    expect(board.getSnapshot().armed[1]).toBeUndefined();
    board.receive(1, 0, { k: "a", what: "act" }, 0);
    c.advance(ARMED_TTL_MS - 1);
    expect(board.getSnapshot().armed[1]).toBe("act");
    c.advance(1);
    expect(board.getSnapshot().armed[1]).toBeUndefined();
    board.receive(1, 0, { k: "a", what: "pass" }, 0);
    board.clear();
    expect(board.getSnapshot()).toBe(NO_MARKS);
  });

  it("drops an armed signal made on another number and tells a listener only of a change", () => {
    const board = createBoard(clock());
    let calls = 0;
    board.subscribe(() => (calls += 1));
    board.receive(1, 3, { k: "a", what: "pass" }, 4);
    expect(calls).toBe(0);
    board.receive(1, 4, { k: "a", what: "pass" }, 4);
    board.receive(1, 4, { k: "a", what: "pass" }, 4);
    expect(calls).toBe(1);
  });
});

describe("the sender", () => {
  function rig() {
    const c = clock();
    const sent: SignalData[] = [];
    return { c, sent, sender: createSender(c, (data) => sent.push(data)) };
  }

  it("sends nothing for a seat that shows nothing, and the first change at once", () => {
    const { sender, sent } = rig();
    sender.show(EMPTY_VIEW);
    expect(sent).toEqual([]);
    sender.show(view({ l: "c:i1" }));
    expect(sent).toEqual([view({ l: "c:i1" })]);
  });

  it("sends a change only, never the same view twice", () => {
    const { sender, sent, c } = rig();
    sender.show(view({ l: "c:i1" }));
    c.advance(SIGNAL_EVERY_MS);
    sender.show(view({ l: "c:i1" }));
    c.advance(SIGNAL_EVERY_MS);
    expect(sent).toHaveLength(1);
  });

  it("sends at most one view each gap, and the newest last", () => {
    const { sender, sent, c } = rig();
    sender.show(view({ l: "c:i1" }));
    c.advance(10);
    sender.show(view({ l: "c:i2" }));
    c.advance(10);
    sender.show(view({ l: "c:i3" }));
    expect(sent).toHaveLength(1);
    c.advance(SIGNAL_EVERY_MS);
    expect(sent).toEqual([view({ l: "c:i1" }), view({ l: "c:i3" })]);
  });

  it("sends nothing for a change that went back before the gap ended", () => {
    const { sender, sent, c } = rig();
    sender.show(view({ l: "c:i1" }));
    c.advance(10);
    sender.show(view({ l: "c:i2" }));
    sender.show(view({ l: "c:i1" }));
    c.advance(SIGNAL_EVERY_MS);
    expect(sent).toHaveLength(1);
  });

  it("holds the rate over a long run of changes", () => {
    const { sender, sent, c } = rig();
    for (let at = 0; at < 100; at += 1) {
      sender.show(view({ d: { at: "c:i1", x: (at % 100) / 100, y: 0.5 } }));
      c.advance(16);
    }
    c.advance(SIGNAL_EVERY_MS);
    // 1.6 seconds of movement: at most one view each 100 ms and the first one.
    expect(sent.length).toBeLessThanOrEqual(Math.ceil((100 * 16) / SIGNAL_EVERY_MS) + 1);
    expect(sent.at(-1)).toEqual(view({ d: { at: "c:i1", x: 0.99, y: 0.5 } }));
  });

  it("sends nothing while paused, drops what waited, and sends again after resume", () => {
    const { sender, sent, c } = rig();
    sender.show(view({ l: "c:i1" }));
    sender.show(view({ l: "c:i2" }));
    sender.pause();
    c.advance(SIGNAL_EVERY_MS * 2);
    sender.show(view({ l: "c:i3" }));
    expect(sent).toHaveLength(1);
    sender.resume();
    sender.show(view({ l: "c:i3" }));
    expect(sent.at(-1)).toEqual(view({ l: "c:i3" }));
  });

  it("points at most once each POINT_EVERY_MS and says when it did not", () => {
    const { sender, sent, c } = rig();
    expect(sender.point("c:i1")).toBe(true);
    expect(sender.point("c:i2")).toBe(false);
    c.advance(POINT_EVERY_MS);
    expect(sender.point("c:i2")).toBe(true);
    expect(sent).toEqual([{ k: "p", at: "c:i1" }, { k: "p", at: "c:i2" }]);
  });
});

describe("the sender's place Point and armed button", () => {
  function rig() {
    const c = clock();
    const sent: SignalData[] = [];
    return { c, sent, sender: createSender(c, (data) => sent.push(data)) };
  }

  it("points at a place on the Point's own rate, shared with a Point at a card", () => {
    const { sender, sent, c } = rig();
    expect(sender.point("c:i1")).toBe(true);
    expect(sender.spot("staging")).toBe(false);
    c.advance(POINT_EVERY_MS);
    expect(sender.spot("staging")).toBe(true);
    expect(sender.point("c:i2")).toBe(false);
    expect(sent).toEqual([{ k: "p", at: "c:i1" }, { k: "s", on: "staging" }]);
  });

  it("sends the armed button on change only, and nothing while paused", () => {
    const { sender, sent } = rig();
    sender.arm(null);
    sender.arm("pass");
    sender.arm("pass");
    sender.arm(null);
    sender.pause();
    sender.arm("act");
    sender.resume();
    sender.arm("act");
    expect(sent).toEqual([{ k: "a", what: "pass" }, { k: "a", what: null }, { k: "a", what: "act" }]);
  });

  it("sends a held armed button again before the board lets it expire, and stops when it is cleared, paused or stopped", () => {
    const { sender, sent, c } = rig();
    sender.arm("act");
    c.advance(ARMED_TTL_MS / 2);
    c.advance(ARMED_TTL_MS / 2);
    expect(sent).toEqual([{ k: "a", what: "act" }, { k: "a", what: "act" }, { k: "a", what: "act" }]);
    sender.arm(null);
    c.advance(ARMED_TTL_MS * 3);
    expect(sent).toHaveLength(4);
    sender.arm("pass");
    sender.pause();
    c.advance(ARMED_TTL_MS * 3);
    expect(sent).toHaveLength(5);
    sender.resume();
    sender.arm("pass");
    sender.stop();
    c.advance(ARMED_TTL_MS * 3);
    expect(sent).toHaveLength(6);
  });
});

describe("a phrase on a card", () => {
  it("takes a Point's place: one mark for the seat, counted and expired like a Point, with its phrase", () => {
    const c = clock();
    const board = createBoard(c);
    board.receive(1, 0, { k: "p", at: "c:i2" }, 0);
    board.receive(1, 0, { k: "t", at: "c:i3", say: "needHelp" }, 0);
    expect(board.getSnapshot().points[1]).toEqual({ at: "c:i3", count: 2, say: "needHelp" });
    board.receive(1, 0, { k: "p", at: "c:i4" }, 0);
    expect(board.getSnapshot().points[1]).toEqual({ at: "c:i4", count: 3 });
    board.receive(1, 0, { k: "t", at: "c:i3", say: "leaveIt" }, 0);
    c.advance(POINT_TTL_MS);
    expect(board.getSnapshot().points[1]).toBeUndefined();
  });

  it("drops a phrase made on another log number, and a tap dismisses it", () => {
    const board = createBoard(clock());
    board.receive(1, 3, { k: "t", at: "c:i3", say: "takeEnemy" }, 4);
    expect(board.getSnapshot().points).toEqual({});
    board.receive(1, 4, { k: "t", at: "c:i3", say: "takeEnemy" }, 4);
    board.dismiss(1);
    expect(board.getSnapshot().points).toEqual({});
  });

  it("is sent on the Point rate, shared with a Point and a Point at a place", () => {
    const c = clock();
    const sent: SignalData[] = [];
    const sender = createSender(c, (data) => sent.push(data));
    expect(sender.phrase("c:i3", "canDefend")).toBe(true);
    expect(sender.point("c:i3")).toBe(false);
    c.advance(POINT_EVERY_MS);
    expect(sender.spot("staging")).toBe(true);
    expect(sent).toEqual([{ k: "t", at: "c:i3", say: "canDefend" }, { k: "s", on: "staging" }]);
    sender.pause();
    expect(sender.phrase("c:i3", "leaveIt")).toBe(false);
  });
});
