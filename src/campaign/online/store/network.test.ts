// The online store and the network (docs/architecture.md, Online session, The connection and presence): the platform says the network is gone before the socket noticed, the link lets the socket go at once and says when it tries again,
// Try now connects at once, and a presence message that says a seat left stamps the time. A fake socket and virtual clocks stand in for the platform; the session is the real one.
import { beforeAll, describe, expect, it } from "vitest";

import { onlineKit, type Kit } from "../../../../test/harness/online/kit.ts";
import type { RoomView } from "../protocol/index.ts";
import { openSession, type LinkSocket } from "../session/index.ts";

import { createScheduler, type Clocks } from "./scheduler.ts";
import { createOnlineStore } from "./store.ts";

let kit: Kit;
beforeAll(async () => {
  kit = await onlineKit();
}, 60_000);

class FakeSocket implements LinkSocket {
  closes = 0;
  onopen: (() => void) | null = null;
  onmessage: ((text: string) => void) | null = null;
  onclose: (() => void) | null = null;
  send(): void {}
  close(): void {
    this.closes += 1;
    this.onclose?.();
  }
}

const PLAYER = { role: "seat", seat: 1, publicId: "B".repeat(22) } as const;

const roomView = (): RoomView => ({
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
});

function rig() {
  let clock = 0;
  const timers: { at: number; run: () => void; live: boolean }[] = [];
  const made: Clocks = {
    setTimer: (ms, run) => {
      const timer = { at: clock + ms, run, live: true };
      timers.push(timer);
      return () => void (timer.live = false);
    },
    nextFrame: (run) => {
      run();
      return () => undefined;
    },
    tick: () => clock,
  };
  // Runs the timers that fall due within `ms`, oldest first, and leaves the clock at the end of the span.
  const due = (until: number) => timers.filter((timer) => timer.live && timer.at <= until).sort((a, b) => a.at - b.at)[0];
  const advance = async (ms: number): Promise<void> => {
    const until = clock + ms;
    await Promise.resolve();
    for (let next = due(until); next; next = due(until)) {
      next.live = false;
      clock = next.at;
      next.run();
      await Promise.resolve();
    }
    clock = until;
  };
  const sockets: FakeSocket[] = [];
  const store = createOnlineStore({
    session: openSession(kit.config("b2")).session,
    openSocket: () => {
      const socket = new FakeSocket();
      sockets.push(socket);
      return Promise.resolve(socket);
    },
    saveCopy: () => undefined,
    scheduler: createScheduler(made),
    now: () => clock,
    random: () => 0,
  });
  /** Starts the store and joins the lobby on the first socket. */
  const joined = async (): Promise<void> => {
    store.start();
    await advance(0);
    sockets[0]?.onopen?.();
    sockets[0]?.onmessage?.(JSON.stringify({ type: "joined", you: PLAYER, room: roomView(), deal: null }));
  };
  return { store, sockets, advance, joined, clock: () => clock };
}

describe("the network", () => {
  it("lets the socket go when the platform says the network is gone, and says when the link tries again", async () => {
    const r = rig();
    await r.joined();
    expect(r.store.getSnapshot().status).toEqual({ kind: "lobby" });
    expect(r.store.getSnapshot().retryAt).toBeNull();
    await r.advance(10_000);
    r.store.network(false);
    expect(r.sockets[0]?.closes).toBe(1);
    const down = r.store.getSnapshot();
    expect(down.status).toEqual({ kind: "disconnected" });
    // The first wait after a loss is 1 to 5 seconds (the test's random gives the least).
    expect(down.retryAt).toBe(r.clock() + 1_000);
    await r.advance(1_000);
    expect(r.sockets).toHaveLength(2);
    expect(r.store.getSnapshot().retryAt).toBeNull();
  });

  it("connects at once when the network is back, and leaves a joined socket alone", async () => {
    const r = rig();
    await r.joined();
    r.store.network(true);
    await r.advance(0);
    expect(r.sockets).toHaveLength(1);
    expect(r.sockets[0]?.closes).toBe(0);
    r.store.network(false);
    r.store.network(true);
    await r.advance(0);
    expect(r.sockets).toHaveLength(2);
    expect(r.store.getSnapshot().retryAt).toBeNull();
  });

  it("connects at once for Try now, whatever the wait", async () => {
    const r = rig();
    await r.joined();
    r.sockets[0]?.close();
    expect(r.store.getSnapshot().retryAt).not.toBeNull();
    r.store.retryNow();
    await r.advance(0);
    expect(r.sockets).toHaveLength(2);
    expect(r.store.getSnapshot().retryAt).toBeNull();
  });

  it("does nothing for a store that is stopped or hidden", async () => {
    const r = rig();
    r.store.network(false);
    r.store.retryNow();
    await r.advance(0);
    expect(r.sockets).toHaveLength(0);
    await r.joined();
    r.store.background();
    r.store.network(true);
    r.store.retryNow();
    await r.advance(0);
    expect(r.sockets).toHaveLength(1);
    r.store.stop();
    r.store.network(false);
    expect(r.store.getSnapshot().retryAt).toBeNull();
  });
});

describe("the other seat's time away", () => {
  it("stamps the time a seat left when the room gives none, keeps the room's own, and clears it when the seat is back", async () => {
    const r = rig();
    await r.joined();
    // The room answers each ping (a silent socket is let go, link.ts, `SILENT_MS`).
    for (let waited = 0; waited < 90_000; waited += 15_000) {
      await r.advance(15_000);
      r.sockets[0]?.onmessage?.("pong");
    }
    r.sockets[0]?.onmessage?.(JSON.stringify({ type: "presence", seats: [{ seat: 0, connected: false }, { seat: 1, connected: true }], spectators: 0 }));
    expect(r.store.getSnapshot().presence[0]).toMatchObject({ connected: false, awaySince: 90_000 });
    // A second message with the seat still away does not move the time.
    await r.advance(30_000);
    r.sockets[0]?.onmessage?.("pong");
    r.sockets[0]?.onmessage?.(JSON.stringify({ type: "presence", seats: [{ seat: 0, connected: false }, { seat: 1, connected: true }], spectators: 1 }));
    expect(r.store.getSnapshot().presence[0]).toMatchObject({ connected: false, awaySince: 90_000 });
    r.sockets[0]?.onmessage?.(JSON.stringify({ type: "presence", seats: [{ seat: 0, connected: true }, { seat: 1, connected: true }], spectators: 1 }));
    expect(r.store.getSnapshot().presence[0]).toMatchObject({ connected: true, awaySince: null });
  });
});
