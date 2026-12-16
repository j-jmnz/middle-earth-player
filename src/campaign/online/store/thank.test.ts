// Thanking the other seat through the store (docs/architecture.md, Room server, After the game): the store sends the id only when the room sent `RoomView.after` (an older room refuses the message) and this device holds a seat.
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
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((text: string) => void) | null = null;
  onclose: (() => void) | null = null;
  send(text: string): void {
    this.sent.push(text);
  }
  close(): void {
    this.onclose?.();
  }
}

const roomView = (after: boolean): RoomView => ({
  code: "R".repeat(22),
  phase: "playing",
  scenarioId: "a-shadow-of-the-past",
  difficulty: "Normal",
  isPublic: false,
  options: { openHands: false, spectators: false },
  seats: [
    { seat: 0, publicId: "A".repeat(22), displayName: "Frodo", ready: true, hasDeck: true, face: null, connected: true },
    { seat: 1, publicId: "B".repeat(22), displayName: "Sam", ready: true, hasDeck: true, face: null, connected: true },
  ],
  spectators: 0,
  stamp: { engine: kit.config("x").stamp.engine, world: null },
  last: 0,
  stopped: null,
  repair: null,
  proposal: null,
  ...(after ? { after: { thanks: [null, null] } } : {}),
});

async function joined(after: boolean, role: "seat" | "spectator") {
  const sockets: FakeSocket[] = [];
  const timers: (() => void)[] = [];
  const clocks: Clocks = { setTimer: (_ms, run) => (timers.push(run), () => undefined), nextFrame: (run) => (run(), () => undefined), tick: () => 0 };
  const store = createOnlineStore({
    session: openSession(kit.config("b2")).session,
    openSocket: () => {
      const socket = new FakeSocket();
      sockets.push(socket);
      return Promise.resolve(socket);
    },
    saveCopy: () => undefined,
    scheduler: createScheduler(clocks),
    now: () => 0,
    random: () => 0,
  });
  store.start();
  await Promise.resolve();
  sockets[0]?.onopen?.();
  const you = role === "seat" ? { role, seat: 1, publicId: "B".repeat(22) } : { role, publicId: "C".repeat(22) };
  sockets[0]?.onmessage?.(JSON.stringify({ type: "joined", you, room: roomView(after), deal: null }));
  return { store, socket: sockets[0]! };
}

describe("thank", () => {
  it("sends the id to a room that reads it", async () => {
    const { store, socket } = await joined(true, "seat");
    expect(store.thank("goodPlans")).toBe(true);
    expect(socket.sent.map((text) => JSON.parse(text))).toContainEqual({ type: "thank", say: "goodPlans" });
  });

  it("sends nothing to a room that sent no `after`, and nothing for a spectator", async () => {
    const older = await joined(false, "seat");
    expect(older.store.thank("goodPlans")).toBe(false);
    expect(older.socket.sent.map((text) => JSON.parse(text).type)).not.toContain("thank");
    const watcher = await joined(true, "spectator");
    expect(watcher.store.thank("goodPartner")).toBe(false);
  });
});
