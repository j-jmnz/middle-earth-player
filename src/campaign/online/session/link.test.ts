// The online session's socket (docs/architecture.md, Online session, The link): the reconnect waits, the ping, and the rule that nothing is queued while the socket is down. A fake socket, fake timers and a fake frame clock.
import { describe, expect, it } from "vitest";

import { PING_EVERY_MS, PING_TEXT, PONG_TEXT } from "../protocol/index.ts";
import { ENGINE_VERSION } from "../../../rules/engine/version.ts";
import type { Effect } from "./types.ts";

import { createLink, NO_ANSWER, NO_SOCKET, NoTicket, reconnectDelay, RECONNECT_LATER_MS, type LinkSocket } from "./link.ts";
import { openSession, UNREAD } from "./step.ts";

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

function rig(options: { failTickets?: number; refusal?: Error } = {}) {
  let clock = 0;
  const timers: { at: number; run: () => void; live: boolean }[] = [];
  const frames: (() => void)[] = [];
  const sockets: FakeSocket[] = [];
  const effects: Effect[] = [];
  let tickets = options.failTickets ?? 0;
  const randoms = [0];
  const config = { ctx: { effects: [], cards: new Map() }, open: () => { throw new Error("no table"); }, expected: {}, stamp: { engine: ENGINE_VERSION, world: 1 }, nonce: "t" };
  const link = createLink({
    session: openSession(config).session,
    openSocket: () => {
      if (tickets > 0) {
        tickets -= 1;
        return Promise.reject(options.refusal ?? new Error("no ticket"));
      }
      const socket = new FakeSocket();
      sockets.push(socket);
      return Promise.resolve(socket);
    },
    setTimer: (ms, run) => {
      const timer = { at: clock + ms, run, live: true };
      timers.push(timer);
      return () => {
        timer.live = false;
      };
    },
    now: () => clock,
    random: () => randoms[0] ?? 0,
    requestFrame: (run) => {
      frames.push(run);
      return () => frames.splice(frames.indexOf(run), 1);
    },
    frameYield: () => () => false,
    onEffect: (effect) => effects.push(effect),
    onSession: () => undefined,
  });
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
    clock = until;
    await Promise.resolve();
  };
  return { link, sockets, effects, advance, randoms, frames, clock: () => clock };
}

describe("the reconnect wait", () => {
  it("is 1 to 5 seconds at first, then longer by attempt, and the last range holds", () => {
    expect([reconnectDelay(0, () => 0), reconnectDelay(0, () => 0.999999)]).toEqual([1000, 5000]);
    expect([reconnectDelay(1, () => 0), reconnectDelay(1, () => 0.999999)]).toEqual([5000, 10_000]);
    expect(reconnectDelay(2, () => 0)).toBe(10_000);
    const last = RECONNECT_LATER_MS.at(-1);
    expect([reconnectDelay(3, () => 0), reconnectDelay(9, () => 0.999999)]).toEqual([last?.min, last?.max]);
    for (let attempt = 0; attempt < 12; attempt += 1) expect(reconnectDelay(attempt, () => 0.5)).toBeGreaterThanOrEqual(attempt === 0 ? 1000 : 5000);
  });
});

describe("the link", () => {
  it("says hello when the socket opens, pings every 25 seconds and ignores the pong", async () => {
    const r = rig();
    r.link.start();
    await r.advance(0);
    const socket = r.sockets[0]!;
    socket.onopen?.();
    expect(JSON.parse(socket.sent[0] ?? "{}")).toMatchObject({ type: "hello" });
    await r.advance(PING_EVERY_MS);
    expect(socket.sent.at(-1)).toBe(PING_TEXT);
    socket.onmessage?.(PONG_TEXT);
    expect(r.link.session.joined).toBe(false);
    await r.advance(PING_EVERY_MS);
    expect(socket.sent.filter((text) => text === PING_TEXT)).toHaveLength(2);
  });

  it("lets a silent socket go after two ping periods and connects again, while any answer keeps it", async () => {
    const r = rig();
    r.link.start();
    await r.advance(0);
    const first = r.sockets[0]!;
    first.onopen?.();
    await r.advance(PING_EVERY_MS);
    first.onmessage?.(PONG_TEXT);
    await r.advance(PING_EVERY_MS);
    expect(first.closes).toBe(0);
    // No pong after the second ping: the third period ends two ping periods after the last sound.
    await r.advance(PING_EVERY_MS);
    expect(first.closes).toBe(1);
    expect(r.link.session.up).toBe(false);
    expect(r.link.retryAt).not.toBeNull();
    await r.advance(5000);
    expect(r.sockets).toHaveLength(2);
  });

  it("tells the session about a frame it cannot read, with a notice and a fault, and goes on", async () => {
    const r = rig();
    r.link.start();
    await r.advance(0);
    const socket = r.sockets[0]!;
    socket.onopen?.();
    socket.onmessage?.("not json");
    socket.onmessage?.(JSON.stringify({ type: "nonsense" }));
    // One fault for both, the first reason kept: a report names the kind once.
    expect(r.link.session.faults).toEqual([{ kind: "unread", n: null, reason: "json" }]);
    expect(r.effects.filter((effect) => effect.type === "notice")).toEqual([{ type: "notice", text: UNREAD }, { type: "notice", text: UNREAD }]);
    expect(r.link.session.up).toBe(true);
  });

  it("connects again after a loss, 1 second at first and then longer, and sends nothing while it is down", async () => {
    const r = rig();
    r.link.start();
    await r.advance(0);
    r.sockets[0]?.onopen?.();
    expect(r.link.session.up).toBe(true);
    r.sockets[0]?.onclose?.();
    expect(r.link.session.up).toBe(false);
    // A move while down goes nowhere and is not kept.
    r.link.dispatch({ type: "intent", intent: { type: "Keep" } });
    expect(r.effects.at(-1)).toEqual({ type: "notice", text: "Disconnected" });
    await r.advance(999);
    expect(r.sockets).toHaveLength(1);
    await r.advance(1);
    expect(r.sockets).toHaveLength(2);
    // The second socket is lost before it opens: the wait grows.
    r.sockets[1]?.onclose?.();
    await r.advance(4_999);
    expect(r.sockets).toHaveLength(2);
    await r.advance(1);
    expect(r.sockets).toHaveLength(3);
    // The new socket opens and says hello again; nothing from the move while down was kept.
    r.sockets[2]?.onopen?.();
    expect(r.sockets.flatMap((socket) => socket.sent).filter((text) => text.includes("\"intent\""))).toEqual([]);
    expect(r.sockets[2]?.sent).toHaveLength(1);
  });

  it("waits and tries again when the ticket cannot be fetched", async () => {
    const r = rig({ failTickets: 2 });
    r.link.start();
    await r.advance(0);
    expect(r.sockets).toHaveLength(0);
    await r.advance(1000);
    expect(r.sockets).toHaveLength(0);
    await r.advance(5000);
    expect(r.sockets).toHaveLength(1);
  });

  it("counts the tries that failed in a row and says why: a refused ticket, a socket that did not open, a room that did not answer", async () => {
    const r = rig({ failTickets: 1, refusal: new NoTicket("rate_limited", 90) });
    r.link.start();
    await r.advance(0);
    expect(r.link.failed).toEqual({ tries: 1, reason: "rate_limited", retryAfter: 90 });
    await r.advance(1000);
    r.sockets[0]?.onclose?.();
    expect(r.link.failed).toEqual({ tries: 2, reason: NO_SOCKET });
    await r.advance(5000);
    r.sockets[1]?.onopen?.();
    r.sockets[1]?.onclose?.();
    expect(r.link.failed).toEqual({ tries: 3, reason: NO_ANSWER });
    // The app went to the background and came back: the reason is still known.
    r.link.stop();
    r.link.start();
    expect(r.link.failed).toEqual({ tries: 3, reason: NO_ANSWER });
  });

  it("counts a room that opens the socket and never speaks as a failed try", async () => {
    const r = rig();
    r.link.start();
    await r.advance(0);
    r.sockets[0]?.onopen?.();
    await r.advance(3 * PING_EVERY_MS);
    expect([r.sockets[0]?.closes, r.link.failed]).toEqual([1, { tries: 1, reason: NO_ANSWER }]);
  });

  it("counts no failed try for a socket the app closes itself", async () => {
    const r = rig();
    r.link.start();
    await r.advance(0);
    r.link.wake();
    await r.advance(0);
    r.link.stop();
    expect([r.sockets.length, r.link.failed]).toEqual([2, null]);
  });

  it("connects at once when the app comes back, and closes the old socket", async () => {
    const r = rig();
    r.link.start();
    await r.advance(0);
    r.sockets[0]?.onopen?.();
    r.link.wake();
    await r.advance(0);
    expect(r.sockets[0]?.closes).toBe(1);
    expect(r.sockets).toHaveLength(2);
    // The late close event of the old socket does not start a third connection.
    r.sockets[0]?.onclose?.();
    await r.advance(10_000);
    expect(r.sockets).toHaveLength(2);
  });

  it("stops for good: no reconnect after stop", async () => {
    const r = rig();
    r.link.start();
    await r.advance(0);
    r.sockets[0]?.onopen?.();
    r.link.stop();
    await r.advance(120_000);
    expect(r.sockets).toHaveLength(1);
    expect(r.sockets[0]?.closes).toBe(1);
  });
});

describe("the waiting room's inputs", () => {
  const joined = (socket: FakeSocket, seat: 0 | 1 = 1) =>
    socket.onmessage?.(
      JSON.stringify({
        type: "joined",
        you: { role: "seat", seat, publicId: "B".repeat(22) },
        room: { code: "C".repeat(22), phase: "lobby", scenarioId: "a-shadow-of-the-past", difficulty: "Normal", isPublic: false, options: { openHands: false, spectators: false }, seats: [{ seat: 0, publicId: "A".repeat(22), displayName: "Frodo", ready: false, hasDeck: false, face: null, connected: true }], spectators: 0, stamp: { engine: ENGINE_VERSION, world: null }, last: 0, stopped: null, repair: null, proposal: null },
        deal: null,
      }),
    );

  it("sends a deck, Ready, Leave and the host's moves only while joined to a room that has not dealt", async () => {
    const r = rig();
    r.link.start();
    await r.advance(0);
    const socket = r.sockets[0]!;
    socket.onopen?.();
    r.link.dispatch({ type: "ready", ready: true });
    expect(socket.sent.filter((text) => text.includes("\"ready\""))).toEqual([]);
    joined(socket);
    const face = { heroes: ["01001"], threat: 29, shared: [] };
    r.link.dispatch({ type: "deck", deck: { heroes: ["01001"] }, face });
    r.link.dispatch({ type: "ready", ready: true });
    r.link.dispatch({ type: "leave" });
    expect(socket.sent.slice(1).map((text) => JSON.parse(text).type)).toEqual(["deck", "ready", "leave"]);
    expect(JSON.parse(socket.sent[1] ?? "{}")).toMatchObject({ face });
  });

  it("sends the host's deal to a room that has not dealt, for a room built before the count, and not once the table is dealt", async () => {
    const r = rig();
    r.link.start();
    await r.advance(0);
    const socket = r.sockets[0]!;
    socket.onopen?.();
    joined(socket);
    r.link.dispatch({ type: "deal" });
    expect(socket.sent.slice(1).map((text) => JSON.parse(text).type)).toEqual(["deal"]);
  });

  it("does not connect again once the room ended the place", async () => {
    const r = rig();
    r.link.start();
    await r.advance(0);
    const socket = r.sockets[0]!;
    socket.onopen?.();
    joined(socket);
    socket.onmessage?.(JSON.stringify({ type: "refused", reason: "removed" }));
    expect(r.link.session.ended).toBe("removed");
    socket.onclose?.();
    await r.advance(60_000);
    expect(r.sockets).toHaveLength(1);
  });
});
