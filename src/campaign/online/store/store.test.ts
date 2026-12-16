// The online store (docs/architecture.md, Online session, The store): a snapshot that keeps its identity while nothing it holds changed, the effects it runs, the background and the foreground, and the replay's
// frame slices. A fake socket and virtual clocks stand in for the platform; the session is the real one.
import { beforeAll, describe, expect, it } from "vitest";

import { onlineDigest } from "../../../rules/engine/online-digest.ts";
import { legalIntents, type PlayerIntent } from "../../../rules/engine/reduce.ts";
import { isWindowOf } from "../../../rules/engine/sender.ts";
import { onlineKit, type Kit } from "../../../../test/harness/online/kit.ts";
import type { RoomView } from "../protocol/index.ts";
import { openSession, type LinkSocket, type StoredCopy } from "../session/index.ts";

import { closeAllStores, holdStore, openStores, rekeyStore, storeOf } from "./registry.ts";
import { createScheduler, FRAME_BUDGET_MS, type Clocks } from "./scheduler.ts";
import { createOnlineStore, type OnlineStore } from "./store.ts";

let kit: Kit;
beforeAll(async () => {
  kit = await onlineKit();
}, 60_000);

class FakeSocket implements LinkSocket {
  sent: string[] = [];
  closes = 0;
  onopen: (() => void) | null = null;
  onmessage: ((text: string) => void) | null = null;
  onclose: (() => void) | null = null;
  send(text: string): void {
    this.sent.push(text);
  }
  close(): void {
    this.closes += 1;
    this.onclose?.();
  }
}

/** Virtual clocks: timers and frames run when the test says so. */
function clocks() {
  let clock = 0;
  const timers: { at: number; run: () => void; live: boolean }[] = [];
  const frames: (() => void)[] = [];
  const state = { spend: 0 };
  const made: Clocks = {
    setTimer: (ms, run) => {
      const timer = { at: clock + ms, run, live: true };
      timers.push(timer);
      return () => void (timer.live = false);
    },
    nextFrame: (run) => {
      frames.push(run);
      return () => void frames.splice(frames.indexOf(run), 1);
    },
    // Each read of the frame clock costs `spend` ms.
    tick: () => (clock += state.spend),
  };
  const advance = async (ms: number): Promise<void> => {
    const until = clock + ms;
    for (;;) {
      await Promise.resolve();
      const next = timers.filter((timer) => timer.live && timer.at <= until).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      next.live = false;
      clock = next.at;
      next.run();
    }
    await Promise.resolve();
  };
  const runFrames = (): number => {
    const run = frames.splice(0);
    for (const frame of run) frame();
    return run.length;
  };
  return { made, advance, runFrames, state, frames };
}

function rig(copy?: StoredCopy, over: { notReachable?: boolean; now?: () => number } = {}) {
  const c = clocks();
  const sockets: FakeSocket[] = [];
  const saved: StoredCopy[] = [];
  const shown: unknown[] = [];
  const store = createOnlineStore({
    session: openSession(kit.config("b2"), copy).session,
    openSocket: () => {
      if (over.notReachable) return Promise.reject(new Error("no ticket"));
      const socket = new FakeSocket();
      sockets.push(socket);
      return Promise.resolve(socket);
    },
    saveCopy: (made) => saved.push(made),
    scheduler: createScheduler(c.made),
    now: over.now ?? (() => 0),
    random: () => 0,
    onShow: (state) => shown.push(state),
  });
  return { store, sockets, saved, shown, ...c };
}

const keep: PlayerIntent = { type: "Keep" };

const roomView = (patch: Partial<RoomView> = {}): RoomView => ({
  code: "R".repeat(22),
  phase: "lobby",
  scenarioId: "a-shadow-of-the-past",
  difficulty: "Normal",
  isPublic: false,
  options: { openHands: false, spectators: false },
  seats: [
    { seat: 0, publicId: "A".repeat(22), displayName: "Frodo", ready: false, hasDeck: false, face: null, connected: true },
    { seat: 1, publicId: "B".repeat(22), displayName: "Sam", ready: false, hasDeck: false, face: null, connected: true },
  ],
  spectators: 0,
  stamp: { engine: kit.config("x").stamp.engine, world: null },
  last: 0,
  stopped: null,
  repair: null,
  proposal: null,
  ...patch,
});

const said = (socket: FakeSocket | undefined, message: object): void => socket?.onmessage?.(JSON.stringify(message));

describe("the snapshot", () => {
  it("starts connecting, keeps its identity while nothing changed and tells a listener when something did", async () => {
    const r = rig();
    const first = r.store.getSnapshot();
    expect(first.status).toEqual({ kind: "connecting" });
    expect(first.shown).toBeNull();
    expect(first.presence).toEqual([]);
    let calls = 0;
    const off = r.store.subscribe(() => (calls += 1));
    r.store.start();
    await r.advance(0);
    expect(r.store.getSnapshot()).toBe(first);
    expect(calls).toBe(0);
    r.sockets[0]?.onopen?.();
    said(r.sockets[0], { type: "joined", you: { role: "seat", seat: 1, publicId: "B".repeat(22) }, room: roomView(), deal: null });
    const lobby = r.store.getSnapshot();
    expect(lobby).not.toBe(first);
    expect(lobby.status).toEqual({ kind: "lobby" });
    expect(lobby.seat).toBe(1);
    expect(lobby.room?.seats).toHaveLength(2);
    expect(calls).toBeGreaterThan(0);
    off();
    const seen = calls;
    said(r.sockets[0], { type: "presence", seats: [{ seat: 0, connected: false }, { seat: 1, connected: true }], spectators: 0 });
    expect(calls).toBe(seen);
  });

  it("carries the table's Open hands option from the room's picture, and flips it when the room says the option changed", async () => {
    const r = rig();
    r.store.start();
    await r.advance(0);
    expect(r.store.getSnapshot().openHands).toBe(false);
    r.sockets[0]?.onopen?.();
    said(r.sockets[0], { type: "joined", you: { role: "seat", seat: 1, publicId: "B".repeat(22) }, room: roomView({ options: { openHands: true, spectators: false } }), deal: null });
    const open = r.store.getSnapshot();
    expect(open.openHands).toBe(true);
    said(r.sockets[0], { type: "room", room: roomView({ options: { openHands: false, spectators: false } }) });
    expect(r.store.getSnapshot().openHands).toBe(false);
    said(r.sockets[0], { type: "room", room: roomView({ options: { openHands: false, spectators: false } }) });
    expect(r.store.getSnapshot().openHands).toBe(false);
  });

  it("gives each seat's presence, and the same objects while the seats did not change", async () => {
    const r = rig();
    r.store.start();
    await r.advance(0);
    r.sockets[0]?.onopen?.();
    said(r.sockets[0], { type: "joined", you: { role: "seat", seat: 1, publicId: "B".repeat(22) }, room: roomView(), deal: null });
    const before = r.store.getSnapshot();
    expect(before.presence).toEqual([
      { seat: 0, publicId: "A".repeat(22), displayName: "Frodo", connected: true, awaySince: null },
      { seat: 1, publicId: "B".repeat(22), displayName: "Sam", connected: true, awaySince: null },
    ]);
    said(r.sockets[0], { type: "presence", seats: [{ seat: 0, connected: false }, { seat: 1, connected: true }], spectators: 1 });
    const after = r.store.getSnapshot();
    expect(after.presence.map((item) => item.connected)).toEqual([false, true]);
    expect(after.room?.spectators).toBe(1);
    expect(after.status).toBe(before.status);
    said(r.sockets[0], { type: "presence", seats: [{ seat: 0, connected: false }, { seat: 1, connected: true }], spectators: 1 });
    expect(r.store.getSnapshot()).toBe(after);
  });

  it("holds an absent seat's time from the room, forgets it when the seat is back, and gives or takes no seat before a game is dealt", async () => {
    const r = rig();
    r.store.start();
    await r.advance(0);
    r.sockets[0]?.onopen?.();
    const base = roomView();
    said(r.sockets[0], { type: "joined", you: { role: "seat", seat: 1, publicId: "B".repeat(22) }, room: { ...base, seats: base.seats.map((seat) => (seat.seat === 0 ? { ...seat, connected: false, awaySince: 5 } : seat)) }, deal: null });
    expect(r.store.getSnapshot().presence[0]).toMatchObject({ connected: false, awaySince: 5 });
    said(r.sockets[0], { type: "presence", seats: [{ seat: 0, connected: true }, { seat: 1, connected: true }], spectators: 0 });
    expect(r.store.getSnapshot().presence[0]).toMatchObject({ connected: true, awaySince: null });
    expect(r.store.getSnapshot().canHandOver).toBe(false);
    const sent = r.sockets[0]?.sent.length;
    for (const type of ["giveSeat", "takeSeat", "endTable", "continueAlone"] as const) r.store.dispatch({ type });
    expect(r.sockets[0]?.sent.length).toBe(sent);
  });

  it("gives a selector that returns a stable value, the same one for the same function", async () => {
    const r = rig();
    const pick = (snapshot: ReturnType<OnlineStore["getSnapshot"]>) => snapshot.status;
    const a = r.store.select(pick);
    expect(r.store.select(pick)).toBe(a);
    const before = a.getSnapshot();
    expect(a.getSnapshot()).toBe(before);
    r.store.start();
    await r.advance(0);
    r.sockets[0]?.onopen?.();
    expect(a.getSnapshot()).toBe(before);
  });

  it("says why a move is refused while the socket is down, and clears the words at the next move", async () => {
    const r = rig();
    r.store.dispatch({ type: "intent", intent: keep });
    const refused = r.store.getSnapshot();
    expect(refused.notice).toBe("Disconnected");
    expect(refused.canAct).toBe(false);
    expect(refused.whyNot).not.toBeNull();
    r.store.dispatch({ type: "undo" });
    expect(r.store.getSnapshot().notice).toBe("Disconnected");
  });
});

describe("a ticket that is refused for good", () => {
  it("stops connecting, says why in the snapshot, and connects again when started again", async () => {
    const r = rig();
    r.store.start();
    await r.advance(0);
    const calls: number[] = [];
    r.store.subscribe(() => calls.push(1));
    r.store.block("no_name");
    expect(r.store.getSnapshot().blocked).toBe("no_name");
    expect(r.store.running).toBe(false);
    expect(calls.length).toBeGreaterThan(0);
    await r.advance(120_000);
    expect(r.sockets).toHaveLength(1);
    r.store.start();
    expect(r.store.getSnapshot().blocked).toBeNull();
    await r.advance(0);
    expect(r.sockets).toHaveLength(2);
  });
});

describe("the copy and the replay", () => {
  async function played() {
    const net = kit.net();
    const [a, b] = net.peers;
    const turns: PlayerIntent[] = [keep, keep, { type: "Pass" }, { type: "Pass" }, { type: "Pass" }, { type: "Pass" }];
    for (const [at, intent] of turns.entries()) net.act(at % 2 === 0 ? a : b, { type: "intent", intent });
    const copy = b.copy!;
    const confirmed = b.session.confirmed!;
    // One more move, which the room holds and the copy does not.
    for (const peer of [a, b]) {
      const intent = legalIntents(peer.session.confirmed!, kit.ctx).find(() => isWindowOf(peer.session.confirmed!, peer.session.seat!));
      if (intent && net.h.room.log.length === 6) net.act(peer, { type: "intent", intent: intent as PlayerIntent });
    }
    return { copy, confirmed, next: net.h.room.log[6]! };
  }

  it("reads a stored copy in frame slices of the budget, shows the table and writes the copy each slice made", async () => {
    const { copy, confirmed, next } = await played();
    const r = rig(copy);
    // The table starts at the deal's opening, before any entry is read.
    expect(onlineDigest(r.store.getSnapshot().shown!)).not.toBe(onlineDigest(confirmed));
    r.state.spend = FRAME_BUDGET_MS;
    r.store.start();
    await r.advance(0);
    let frames = 0;
    while (r.frames.length > 0 && frames < 20) {
      r.runFrames();
      frames += 1;
    }
    // Each slice reads one entry at least and stops when the share is spent: more than one frame.
    expect(frames).toBeGreaterThan(1);
    const snapshot = r.store.getSnapshot();
    expect(snapshot.shown).not.toBeNull();
    expect(onlineDigest(snapshot.shown!)).toBe(onlineDigest(confirmed));
    expect(r.shown.length).toBeGreaterThan(0);
    // The room is not known before it says `joined`, and the slices change nothing the copy holds: nothing is written yet.
    expect(r.saved).toEqual([]);
    r.sockets[0]?.onopen?.();
    said(r.sockets[0], { type: "joined", you: { role: "seat", seat: copy.seat, publicId: "B".repeat(22) }, room: roomView({ code: copy.room, phase: "playing", last: copy.entries.length }), deal: copy.deal });
    expect(r.sockets[0]?.sent.some((text) => text.includes("\"resume\""))).toBe(true);
    // An entry the room accepted is written with the copy's entries before it.
    said(r.sockets[0], { type: "entries", from: copy.entries.length + 1, entries: [next], last: true });
    expect(r.saved.at(-1)?.entries).toHaveLength(copy.entries.length + 1);
    expect(r.saved.at(-1)?.room).toBe(copy.room);
    expect(r.store.getSnapshot().status.kind).not.toBe("connecting");
  });

  it("reads the whole copy in one frame when the share is not spent", async () => {
    const { copy } = await played();
    const r = rig(copy);
    r.state.spend = 0;
    r.store.start();
    await r.advance(0);
    expect(r.runFrames()).toBe(1);
    expect(r.store.session.applied).toBe(copy.entries.length);
  });
});

describe("the foreground and the background", () => {
  it("closes the socket and sends nothing in the background, and connects again at once on return", async () => {
    const r = rig();
    r.store.start();
    await r.advance(0);
    r.sockets[0]?.onopen?.();
    expect(r.store.running).toBe(true);
    r.store.background();
    expect(r.sockets[0]?.closes).toBe(1);
    expect(r.store.running).toBe(false);
    await r.advance(120_000);
    expect(r.sockets).toHaveLength(1);
    r.store.background();
    expect(r.sockets[0]?.closes).toBe(1);
    r.store.foreground();
    await r.advance(0);
    expect(r.sockets).toHaveLength(2);
    expect(r.store.running).toBe(true);
    r.store.foreground();
    await r.advance(0);
    expect(r.sockets).toHaveLength(2);
  });

  it("does nothing to a store that was never started, and a stopped one stays stopped", async () => {
    const r = rig();
    r.store.foreground();
    r.store.background();
    await r.advance(0);
    expect(r.sockets).toHaveLength(0);
    r.store.start();
    r.store.start();
    await r.advance(0);
    expect(r.sockets).toHaveLength(1);
    r.store.stop();
    r.store.foreground();
    await r.advance(60_000);
    expect(r.sockets).toHaveLength(1);
    expect(r.store.running).toBe(false);
  });

  it("tries again after a loss of the ticket and counts nothing as a table", async () => {
    const r = rig(undefined, { notReachable: true });
    r.store.start();
    await r.advance(10_000);
    expect(r.sockets).toHaveLength(0);
    expect(r.store.getSnapshot().status).toEqual({ kind: "connecting" });
  });
});

describe("the registry", () => {
  it("gives the same store for the same room on every ask, and forgets it when it is closed", () => {
    closeAllStores();
    let made = 0;
    const make = (): OnlineStore => {
      made += 1;
      return rig().store;
    };
    const a = holdStore("code-1", make);
    expect(holdStore("code-1", make)).toBe(a);
    expect(made).toBe(1);
    expect(storeOf("code-1")).toBe(a);
    expect(openStores()).toEqual([a]);
    closeAllStores();
    expect(storeOf("code-1")).toBeNull();
    expect(holdStore("code-1", make)).not.toBe(a);
    closeAllStores();
  });

  it("moves a host's table from its first key to the room's code, and leaves a code that is held", () => {
    closeAllStores();
    const a = holdStore("new", () => rig().store);
    rekeyStore("new", "code-3");
    expect(storeOf("new")).toBeNull();
    expect(storeOf("code-3")).toBe(a);
    const b = holdStore("new", () => rig().store);
    rekeyStore("new", "code-3");
    expect(storeOf("code-3")).toBe(a);
    expect(storeOf("new")).toBe(b);
    closeAllStores();
  });

  it("starts and stops a store through the registry's own list", async () => {
    closeAllStores();
    const r = rig();
    holdStore("code-2", () => r.store);
    r.store.start();
    await r.advance(0);
    for (const store of openStores()) store.background();
    expect(r.store.running).toBe(false);
    for (const store of openStores()) store.foreground();
    expect(r.store.running).toBe(true);
    closeAllStores();
    expect(r.store.running).toBe(false);
  });
});

describe("live signals", () => {
  /** A store of seat 1 on a game with two moves, joined and resumed. `time.at` is its clock. */
  async function dealt() {
    const net = kit.net();
    const [a, b] = net.peers;
    for (const [at, intent] of [keep, keep].entries()) net.act(at % 2 === 0 ? a : b, { type: "intent", intent });
    const copy = b.copy!;
    net.act(a, { type: "intent", intent: { type: "Pass" } });
    const next = net.h.room.log[2]!;
    const time = { at: 1000 };
    const r = rig(copy, { now: () => time.at });
    r.store.start();
    await r.advance(0);
    r.runFrames();
    r.sockets[0]?.onopen?.();
    said(r.sockets[0], { type: "joined", you: { role: "seat", seat: copy.seat, publicId: "B".repeat(22) }, room: roomView({ code: copy.room, phase: "playing", last: copy.entries.length }), deal: copy.deal });
    said(r.sockets[0], { type: "entries", from: copy.entries.length + 1, entries: [], last: true });
    return { r, time, n: copy.entries.length, next };
  }
  const sentSignals = (r: { sockets: FakeSocket[] }) => (r.sockets.at(-1)?.sent ?? []).map((text) => JSON.parse(text)).filter((message) => message.type === "signal");
  const view = { k: "v", l: "c:i1", p: null, o: null, d: null };

  it("sends the player's view on the applied number, and again only after the gap, newest last", async () => {
    const { r, time, n } = await dealt();
    r.store.show(view as never);
    expect(sentSignals(r)).toEqual([{ type: "signal", n, data: view }]);
    time.at += 20;
    r.store.show({ ...view, l: "c:i2" } as never);
    r.store.show({ ...view, l: "c:i3" } as never);
    expect(sentSignals(r)).toHaveLength(1);
    time.at += 100;
    await r.advance(100);
    expect(sentSignals(r).map((message) => message.data.l)).toEqual(["c:i1", "c:i3"]);
  });

  it("sends nothing in the background and sends the same view again after the return", async () => {
    const { r, time } = await dealt();
    r.store.show(view as never);
    r.store.background();
    time.at += 500;
    r.store.show({ ...view, l: "c:i2" } as never);
    expect(sentSignals(r)).toHaveLength(1);
    r.store.foreground();
    await r.advance(0);
    r.sockets[1]?.onopen?.();
    said(r.sockets[1], { type: "joined", you: { role: "seat", seat: 1, publicId: "B".repeat(22) }, room: roomView({ phase: "playing" }), deal: r.store.session.deal });
    said(r.sockets[1], { type: "entries", from: r.store.session.applied + 1, entries: [], last: true });
    r.store.show(view as never);
    expect(sentSignals(r)).toHaveLength(1);
    expect(r.sockets[1]?.sent.map((text) => JSON.parse(text).type)).toContain("signal");
  });

  it("holds the other seat's view on the board, drops one made on another number and clears it when the table moves", async () => {
    const { r, n, next } = await dealt();
    said(r.sockets[0], { type: "signal", from: 0, n: n + 3, data: view });
    expect(r.store.board.getSnapshot().views).toEqual({});
    said(r.sockets[0], { type: "signal", from: 0, n, data: view });
    said(r.sockets[0], { type: "signal", from: 0, n, data: { k: "p", at: "c:i2" } });
    expect(r.store.board.getSnapshot().views[0]).toEqual(view);
    // The other seat's next entry moves the table on: the views were about the table before, a Point stays until its time.
    said(r.sockets[0], { type: "entry", entry: next });
    expect(r.store.session.applied).toBe(n + 1);
    expect(r.store.board.getSnapshot().views).toEqual({});
    expect(r.store.board.getSnapshot().points[0]?.at).toBe("c:i2");
  });

  it("fires the decision cue once when the other player's live move brings the decision, and never on open", async () => {
    const { r, n, next } = await dealt();
    const cues: unknown[] = [];
    r.store.cues((cue) => cues.push(cue));
    // The open and the resume that brought the game were no cue; a duplicate of an entry already held is none either.
    said(r.sockets[0], { type: "entry", entry: r.store.session.entries[0] });
    expect(cues).toEqual([]);
    said(r.sockets[0], { type: "entry", entry: next });
    expect(cues).toEqual([{ n: n + 1, by: 0, intent: { type: "Pass" } }]);
    said(r.sockets[0], { type: "entry", entry: next });
    expect(cues).toHaveLength(1);
  });

  it("gives no decision cue for a move that comes with the resume after a drop", async () => {
    const { r, n, next } = await dealt();
    const cues: unknown[] = [];
    r.store.cues((cue) => cues.push(cue));
    r.sockets[0]?.onclose?.();
    await r.advance(60_000);
    r.sockets[1]?.onopen?.();
    said(r.sockets[1], { type: "joined", you: { role: "seat", seat: 1, publicId: "B".repeat(22) }, room: roomView({ phase: "playing", last: n + 1 }), deal: r.store.session.deal });
    said(r.sockets[1], { type: "entries", from: n + 1, entries: [next], last: true });
    expect(r.store.session.applied).toBe(n + 1);
    expect(cues).toEqual([]);
  });

  it("does not change the snapshot, so nothing that reads it renders for a signal", async () => {
    const { r, n } = await dealt();
    const before = r.store.getSnapshot();
    let calls = 0;
    r.store.subscribe(() => (calls += 1));
    said(r.sockets[0], { type: "signal", from: 0, n, data: view });
    r.store.show(view as never);
    expect(r.store.getSnapshot()).toBe(before);
    expect(calls).toBe(0);
  });

  it("clears the board when the socket is lost", async () => {
    const { r, n } = await dealt();
    said(r.sockets[0], { type: "signal", from: 0, n, data: view });
    r.sockets[0]?.onclose?.();
    expect(r.store.board.getSnapshot().views).toEqual({});
  });
});
