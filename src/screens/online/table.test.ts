// An online table's wiring (table.ts): the store made once for a room, the ticket for each connect, the copy read from and written to user.db, the state of the row, and the switch.
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import migrations from "../../../drizzle/migrations";
import { onlineKit, type Kit } from "../../../test/harness/online/kit";
import { closeAllStores, storeOf } from "../../campaign/online";
import type { StoredCopy } from "../../campaign/online/session/copy";
import { reply, signedInIo } from "../account/test-io";
import { listOnlineGames, readOnlineGame, readOnlinePrepared, writeOnlineGame, writeOnlinePrepared } from "../data/online-games";
import { followAppState } from "./lifecycle";
import type { SocketLike } from "./socket";
import { finishTable, openTable } from "./table";

vi.mock("react-native", () => ({ AppState: { addEventListener: () => ({ remove: () => undefined }) } }));

function openUser() {
  const sqlite = new Database(":memory:");
  for (const entry of migrations.journal.entries) {
    const key = `m${entry.idx.toString().padStart(4, "0")}` as keyof typeof migrations.migrations;
    for (const statement of migrations.migrations[key].split("--> statement-breakpoint")) if (statement.trim()) sqlite.exec(statement.trim());
  }
  return drizzle(sqlite);
}

class FakeWebSocket implements SocketLike {
  static made: FakeWebSocket[] = [];
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  readonly url: string;
  constructor(url: string) {
    this.url = url;
    FakeWebSocket.made.push(this);
  }
  send(text: string): void {
    this.sent.push(text);
  }
  close(): void {
    this.onclose?.();
  }
}

let kit: Kit;
let copy: StoredCopy;
/** The copy of the same table at its deal, with no move. */
let dealt: StoredCopy;
beforeAll(async () => {
  kit = await onlineKit();
  const net = kit.net();
  const [a, b] = net.peers;
  dealt = b.copy!;
  for (const [at, intent] of [{ type: "Keep" as const }, { type: "Keep" as const }].entries()) net.act(at % 2 === 0 ? a : b, { type: "intent", intent });
  copy = b.copy!;
}, 60_000);

afterEach(() => {
  closeAllStores();
  FakeWebSocket.made = [];
});

// The ticket request and the socket take several turns of the event loop.
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 30));

async function rig(ticket: (n: number) => Response = (n) => reply(200, { ticket: `t-${n}`, expiresAt: 1 })) {
  const bodies: unknown[] = [];
  let n = 0;
  const io = await signedInIo({ fetch: async (_url, init) => (bodies.push(JSON.parse(String(init.body))), (n += 1), ticket(n)) });
  return { io, bodies, user: openUser() };
}

const args = (r: Awaited<ReturnType<typeof rig>>, code: string | null, config = kit.config("b2")) => ({ user: r.user, io: r.io, config, code, live: true, socket: FakeWebSocket, host: "wss://rooms.test" });

describe("openTable", () => {
  it("makes no store while online play is not live, and touches nothing", async () => {
    const r = await rig();
    expect(openTable({ ...args(r, copy.room), live: false })).toBeNull();
    expect(storeOf(copy.room)).toBeNull();
    expect(r.bodies).toEqual([]);
  });

  it("gives the same store for the same room, so a screen shown again keeps it", async () => {
    const r = await rig();
    const first = openTable(args(r, copy.room));
    expect(openTable(args(r, copy.room))).toBe(first);
    expect(storeOf(copy.room)).toBe(first);
  });

  it("opens from the copy the device holds, and joins the room by its code with a ticket for each connect", async () => {
    const r = await rig();
    writeOnlineGame(r.user, copy, { scenarioId: "a-shadow-of-the-past", other: { publicId: "A".repeat(22), displayName: "Frodo" }, state: "playing" });
    const store = openTable(args(r, copy.room))!;
    expect(store.session.entries).toHaveLength(copy.entries.length);
    store.start();
    await settle();
    expect(r.bodies).toEqual([{ purpose: "join", room: copy.room }]);
    expect(FakeWebSocket.made[0]?.url).toBe(`wss://rooms.test/room/${copy.room}?ticket=t-1&counts=1&phrases=1&results=1&burglar=1&mirror=1&resources=1`);
  });

  it("opens a room as a host with an open ticket, and joins it once the room has answered", async () => {
    const r = await rig();
    const store = openTable({ ...args(r, null, kit.config("a1", { openSpec: kit.spec })), key: "host-1" })!;
    store.start();
    await settle();
    expect(r.bodies).toEqual([{ purpose: "open" }]);
    expect(FakeWebSocket.made[0]?.url).toBe("wss://rooms.test/open?ticket=t-1&counts=1&phrases=1&results=1&burglar=1&mirror=1&resources=1");
    expect(storeOf("host-1")).toBe(store);
  });

  it("stops for good on a refusal a new try will not change, and says which", async () => {
    const r = await rig(() => reply(409, { error: "no_name", message: "m" }));
    const store = openTable(args(r, copy.room))!;
    store.start();
    await settle();
    expect(store.getSnapshot().blocked).toBe("no_name");
    expect(store.running).toBe(false);
    expect(FakeWebSocket.made).toEqual([]);
  });

  it("writes the state of the row when the table is over, with no entry to carry it", async () => {
    const r = await rig();
    writeOnlineGame(r.user, copy, { scenarioId: "a-shadow-of-the-past", other: null, state: "playing" });
    const store = openTable(args(r, copy.room))!;
    store.start();
    await settle();
    const socket = FakeWebSocket.made[0]!;
    socket.onopen?.();
    const room = { code: copy.room, phase: "over", scenarioId: "a-shadow-of-the-past", difficulty: "Normal", isPublic: false, options: { openHands: false, spectators: false }, seats: [{ seat: 0, publicId: "A".repeat(22), displayName: "Frodo", ready: true, hasDeck: true, face: null, connected: true }, { seat: 1, publicId: "B".repeat(22), displayName: "Sam", ready: true, hasDeck: true, face: null, connected: true }], spectators: 0, stamp: { engine: copy.active.engineVersion, world: null }, last: copy.entries.length, stopped: null, repair: null, proposal: null };
    socket.onmessage?.({ data: JSON.stringify({ type: "joined", you: { role: "seat", seat: copy.seat, publicId: "B".repeat(22) }, room, deal: copy.deal }) });
    expect(readOnlineGame(r.user, copy.room)).toMatchObject({ state: "over", other: { displayName: "Frodo" } });
  });

  it.each(["left", "gave", "removed", "ended", "taken"])("clears the kept prepared answer when the room ends the place with %s", async (reason) => {
    const r = await rig();
    writeOnlineGame(r.user, copy, { scenarioId: "a-shadow-of-the-past", other: null, state: "playing" });
    const held = JSON.stringify({ kind: "defend", cardId: "x", round: 1 });
    writeOnlinePrepared(r.user, copy.room, held);
    const store = openTable(args(r, copy.room))!;
    store.start();
    await settle();
    const socket = FakeWebSocket.made[0]!;
    socket.onopen?.();
    expect(readOnlinePrepared(r.user, copy.room)).toBe(held);
    socket.onmessage?.({ data: JSON.stringify({ type: "refused", reason }) });
    expect(store.getSnapshot().status.kind).toBe("ended");
    expect(readOnlinePrepared(r.user, copy.room)).toBeNull();
  });

  it.each([["closed", 0], ["no_room", 0], ["closed", 2], ["no_room", 2]] as const)("keeps the row of a table that is gone (%s) only when it holds a move (%i)", async (reason, moves) => {
    const r = await rig();
    writeOnlineGame(r.user, moves === 0 ? dealt : copy, { scenarioId: "a-shadow-of-the-past", other: null, state: "playing" });
    const store = openTable(args(r, copy.room))!;
    store.start();
    await settle();
    const socket = FakeWebSocket.made[0]!;
    socket.onopen?.();
    socket.onmessage?.({ data: JSON.stringify({ type: "refused", reason }) });
    expect(store.getSnapshot().status.kind).toBe("ended");
    expect(listOnlineGames(r.user)).toHaveLength(moves === 0 ? 0 : 1);
  });

  it("finishTable stops the store, forgets it and deletes the row", async () => {
    const r = await rig();
    writeOnlineGame(r.user, copy, { scenarioId: "a-shadow-of-the-past", other: null, state: "over" });
    const store = openTable(args(r, copy.room))!;
    store.start();
    finishTable(r.user, copy.room);
    expect(store.running).toBe(false);
    expect(storeOf(copy.room)).toBeNull();
    expect(listOnlineGames(r.user)).toEqual([]);
  });
});

describe("the app's foreground", () => {
  it("sends every open store to the background and back, from one listener", async () => {
    const r = await rig();
    const store = openTable(args(r, copy.room))!;
    store.start();
    let listener: ((state: string) => void) | null = null;
    let removed = 0;
    // Making the table started the app's own listener: take it down and give the test's.
    followAppState()();
    const stop = followAppState((on) => {
      listener = on;
      return () => void (removed += 1);
    });
    expect(followAppState(() => () => undefined)).toBe(stop);
    listener!("inactive");
    expect(store.running).toBe(true);
    listener!("background");
    expect(store.running).toBe(false);
    listener!("active");
    expect(store.running).toBe(true);
    stop();
    expect(removed).toBe(1);
  });
});
