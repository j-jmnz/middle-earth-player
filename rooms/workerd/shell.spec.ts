// The room's Durable Object in workerd (docs/architecture.md, Room server, Testing the room): what only the real runtime shows. Sleep between two intents with the sockets held, storage that survives it, the alarm, two
// joins at once while the account server thinks, the ping that is answered, and the Worker's routes. The room's rules are tested in Node (rooms/*.test.ts); these tests play a short game through real sockets.
import { env, evictDurableObject, runDurableObjectAlarm, runInDurableObject, SELF } from "cloudflare:test";
import { describe, expect, it } from "vitest";

import { PROTOCOL_VERSION, ROOM_LIFETIME_MS, type ClientMessage, type OpenSpec, type ServerMessage } from "../../src/campaign/online/protocol/index.ts";

const SPEC: OpenSpec = { scenarioId: "a-journey-to-rhosgobel", difficulty: "Normal", engineVersion: 27, isPublic: false, announce: false, options: { openHands: false, spectators: false } };

interface WorkerdSocket {
  accept(): void;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  addEventListener(type: string, listener: (event: { data?: unknown; code?: number; reason?: string }) => void): void;
}

/** One client socket: it collects every message and says when a wanted one arrived. */
class Peer {
  readonly messages: ServerMessage[] = [];
  readonly texts: string[] = [];
  closed: { code: number; reason: string } | null = null;
  private readonly socket: WorkerdSocket;

  private constructor(socket: WorkerdSocket) {
    this.socket = socket;
    socket.accept();
    socket.addEventListener("message", (event) => {
      const text = String(event.data);
      this.texts.push(text);
      if (text.startsWith("{")) this.messages.push(JSON.parse(text) as ServerMessage);
    });
    socket.addEventListener("close", (event) => {
      this.closed = { code: event.code ?? 0, reason: event.reason ?? "" };
    });
  }

  /** Opens the socket; `hello` is sent at once unless it is null. */
  static async connect(path: string, hello: ClientMessage | null = { type: "hello", protocol: PROTOCOL_VERSION }, headers: Record<string, string> = {}): Promise<Peer> {
    const response = await SELF.fetch(`https://room.example${path}`, { headers: { upgrade: "websocket", ...headers } });
    const socket = (response as Response & { webSocket: WorkerdSocket | null }).webSocket;
    if (!socket) throw new Error(`no socket: ${response.status}`);
    const peer = new Peer(socket);
    if (hello) peer.say(hello);
    return peer;
  }

  say(message: ClientMessage | string): void {
    this.socket.send(typeof message === "string" ? message : JSON.stringify(message));
  }

  close(): void {
    this.socket.close(1000, "done");
  }

  async until<T extends ServerMessage["type"]>(type: T, from = 0): Promise<Extract<ServerMessage, { type: T }>> {
    for (let wait = 0; wait < 300; wait += 1) {
      const found = this.messages.slice(from).find((message): message is Extract<ServerMessage, { type: T }> => message.type === type);
      if (found) return found;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    throw new Error(`no ${type} in ${JSON.stringify(this.messages.slice(from).map((message) => message.type))}`);
  }

  async untilClosed(): Promise<{ code: number; reason: string }> {
    for (let wait = 0; wait < 300 && !this.closed; wait += 1) await new Promise((resolve) => setTimeout(resolve, 10));
    if (!this.closed) throw new Error("not closed");
    return this.closed;
  }
}

const stubOf = (code: string) => env.ROOM.get(env.ROOM.idFromName(code));

let counter = 0;
const ticket = (purpose: "open" | "join", name: string, delay = 0, code = ""): string => `${purpose}:${name}:${delay}:${code}:${(counter += 1)}`;

async function opened(): Promise<{ alice: Peer; code: string }> {
  const alice = await Peer.connect(`/open?ticket=${encodeURIComponent(ticket("open", "alice"))}&counts=1`, { type: "hello", protocol: PROTOCOL_VERSION, open: SPEC });
  const joined = await alice.until("joined");
  return { alice, code: joined.room.code };
}

const join = (name: string, code: string, delay = 0): Promise<Peer> => Peer.connect(`/room/${code}?ticket=${encodeURIComponent(ticket("join", name, delay, code))}&counts=1`);

/** Moves the stored deal time into the past, so the alarm that rings next deals (the count itself is the test "deals when the count runs out"). */
async function bringCountForward(code: string): Promise<void> {
  await runInDurableObject(stubOf(code), (_, state) => {
    const row = state.storage.sql.exec("SELECT value FROM meta WHERE key = 'head'").toArray()[0];
    const head = JSON.parse(String(row?.["value"])) as { dealAt?: number };
    state.storage.sql.exec("UPDATE meta SET value = ? WHERE key = 'head'", JSON.stringify({ ...head, dealAt: Date.now() - 1 }));
  });
  await evictDurableObject(stubOf(code), { webSockets: "hibernate" });
  expect(await runDurableObjectAlarm(stubOf(code))).toBe(true);
}

async function dealt(): Promise<{ alice: Peer; bob: Peer; code: string }> {
  const { alice, code } = await opened();
  const bob = await join("bob", code);
  await bob.until("joined");
  alice.say({ type: "deck", deck: { heroes: ["a"] } });
  bob.say({ type: "deck", deck: { heroes: ["b"] } });
  alice.say({ type: "ready", ready: true });
  bob.say({ type: "ready", ready: true });
  await new Promise((resolve) => setTimeout(resolve, 50));
  await bringCountForward(code);
  await alice.until("dealt");
  await bob.until("dealt");
  alice.say({ type: "resume", last: 0, digest: null });
  bob.say({ type: "resume", last: 0, digest: null });
  await alice.until("entries");
  await bob.until("entries");
  return { alice, bob, code };
}


describe("the Worker's routes", () => {
  it("answers a request that is not an upgrade, another origin, a bad ticket and an unknown path", async () => {
    expect((await SELF.fetch("https://room.example/open?ticket=x")).status).toBe(426);
    expect((await SELF.fetch("https://room.example/open?ticket=x", { headers: { upgrade: "websocket", origin: "https://evil.example" } })).status).toBe(403);
    expect((await SELF.fetch("https://room.example/open", { headers: { upgrade: "websocket" } })).status).toBe(400);
    expect((await SELF.fetch("https://room.example/room/short?ticket=x", { headers: { upgrade: "websocket" } })).status).toBe(404);
    expect((await SELF.fetch("https://room.example/elsewhere?ticket=x", { headers: { upgrade: "websocket" } })).status).toBe(404);
    const peer = await Peer.connect(`/open?ticket=${encodeURIComponent(ticket("open", "origin"))}`, { type: "hello", protocol: PROTOCOL_VERSION, open: SPEC }, { origin: "app://middle-earth-player" });
    await peer.until("joined");
  });
});

describe("a room through real sockets", () => {
  it("opens a room, writes its row and seats a second player", async () => {
    const { alice, code } = await opened();
    expect(code).toHaveLength(22);
    const bob = await join("bob", code);
    expect((await bob.until("joined")).you).toMatchObject({ role: "seat", seat: 1 });
    expect((await alice.until("room")).room.seats).toHaveLength(2);
    const rows = (await env.DESK.snapshot()).rows;
    expect(rows.find((row) => row.code === code)).toMatchObject({ state: "full", hostConnected: true, scenarioId: SPEC.scenarioId });
  });

  it("refuses a first message of another protocol and closes", async () => {
    const peer = await Peer.connect(`/open?ticket=${encodeURIComponent(ticket("open", "old"))}`, { type: "hello", protocol: PROTOCOL_VERSION + 1 });
    expect((await peer.until("refused"))).toMatchObject({ reason: "protocol", update: "room" });
    expect((await peer.untilClosed()).code).toBe(4000);
  });

  it("gives the seat to the answer that comes first when two players join at once", async () => {
    const { alice, code } = await opened();
    const slow = await join("slow", code, 150);
    const quick = await join("quick", code, 5);
    expect((await quick.until("joined")).you).toMatchObject({ role: "seat", seat: 1 });
    expect((await slow.until("refused")).reason).toBe("full");
    expect((await slow.untilClosed()).code).toBe(4005);
    expect((await alice.until("room")).room.seats.map((seat) => seat.displayName)).toEqual(["alice", "quick"]);
  });

  it("counts a wrong code and refuses a join to a room that does not exist", async () => {
    const stray = await join("lost", "ZZZZZZZZZZZZZZZZZZZZZZ");
    expect((await stray.until("refused")).reason).toBe("no_room");
    expect((await env.DESK.snapshot()).wrong).toContain("lost".padEnd(22, "_"));
  });

  it("answers a ping without a message to the room", async () => {
    const { alice } = await opened();
    alice.say("ping");
    for (let wait = 0; wait < 100 && !alice.texts.includes("pong"); wait += 1) await new Promise((resolve) => setTimeout(resolve, 10));
    expect(alice.texts).toContain("pong");
  });
});

describe("sleep", () => {
  it("keeps the sockets, the log and the numbering across a sleep between two intents", async () => {
    const { alice, bob, code } = await dealt();
    alice.say({ type: "intent", base: 0, id: "a1", intent: { type: "Pass" } });
    await bob.until("entry");
    await evictDurableObject(stubOf(code), { webSockets: "hibernate" });
    bob.say({ type: "intent", base: 1, id: "b1", intent: { type: "Pass" } });
    const second = await alice.until("entry", alice.messages.findIndex((message) => message.type === "entry") + 1);
    expect(second.entry).toMatchObject({ n: 2, seat: 1, id: "b1" });
    // The room's log survived: a resend of the first id is answered with its entry and not stored again.
    alice.say({ type: "intent", base: 0, id: "a1", intent: { type: "Pass" } });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(alice.messages.filter((message) => message.type === "entry" && message.entry.id === "a1")).toHaveLength(2);
    const logLength = await runInDurableObject(stubOf(code), (_, state) => Number(state.storage.sql.exec("SELECT COUNT(*) AS count FROM log").toArray()[0]?.["count"]));
    expect(logLength).toBe(2);
  });

  it("answers a ping after a sleep and brings back a player who connects to the sleeping room", async () => {
    const { alice, bob, code } = await dealt();
    alice.say({ type: "intent", base: 0, id: "a1", intent: {} });
    await bob.until("entry");
    await evictDurableObject(stubOf(code), { webSockets: "hibernate" });
    alice.say("ping");
    for (let wait = 0; wait < 100 && !alice.texts.includes("pong"); wait += 1) await new Promise((resolve) => setTimeout(resolve, 10));
    expect(alice.texts).toContain("pong");
    bob.close();
    const again = await join("bob", code);
    await again.until("joined");
    again.say({ type: "resume", last: 0, digest: null });
    const page = await again.until("entries");
    expect(page.entries.map((entry) => entry.id)).toEqual(["a1"]);
  });

  it("takes over a second connection of one account after a sleep and closes the first with the reason", async () => {
    const { alice, bob, code } = await dealt();
    await evictDurableObject(stubOf(code), { webSockets: "hibernate" });
    const second = await join("bob", code);
    await second.until("joined");
    expect((await bob.until("refused")).reason).toBe("taken_over");
    expect((await bob.untilClosed()).code).toBe(4002);
    expect((await alice.until("presence")).seats).toHaveLength(2);
  });
});

describe("a client built before the count", () => {
  it("asks without counts=1: its room pictures hold no dealAt, and its host's deal is taken", async () => {
    const { alice, code } = await opened();
    const old = await Peer.connect(`/room/${code}?ticket=${encodeURIComponent(ticket("join", "old", 0, code))}`);
    await old.until("joined");
    alice.say({ type: "deck", deck: { heroes: ["a"] } });
    old.say({ type: "deck", deck: { heroes: ["b"] } });
    alice.say({ type: "ready", ready: true });
    old.say({ type: "ready", ready: true });
    for (let wait = 0; wait < 100 && !alice.messages.some((message) => message.type === "room" && message.room.dealAt !== undefined); wait += 1) await new Promise((resolve) => setTimeout(resolve, 10));
    expect(alice.messages.some((message) => message.type === "room" && message.room.dealAt !== undefined)).toBe(true);
    expect(old.texts.length).toBeGreaterThan(0);
    expect(JSON.stringify(old.messages)).not.toContain("dealAt");
    alice.say({ type: "deal" });
    await alice.until("dealt");
    await old.until("dealt");
  });
});

describe("the fixed phrases", () => {
  const withPhrases = async (name: string, code: string): Promise<Peer> => Peer.connect(`/room/${code}?ticket=${encodeURIComponent(ticket("join", name, 0, code))}&counts=1&phrases=1`);

  it("pass `phrases=1` through the Worker, are stored as ids and come back after a sleep, and an older client is sent none", async () => {
    const alice = await Peer.connect(`/open?ticket=${encodeURIComponent(ticket("open", "alice"))}&counts=1&phrases=1`, { type: "hello", protocol: PROTOCOL_VERSION, open: SPEC });
    const code = (await alice.until("joined")).room.code;
    const bob = await withPhrases("bob", code);
    expect((await bob.until("joined")).room.talk).toEqual({ reads: [true, true], free: [false, false] });
    alice.say({ type: "phrase", say: "goodPlan" });
    expect((await bob.until("chat")).message).toMatchObject({ seat: 0, say: "goodPlan" });
    await evictDurableObject(stubOf(code), { webSockets: "hibernate" });
    const back = await withPhrases("bob", code);
    await back.until("joined");
    expect((await back.until("chatLog")).messages).toEqual([expect.objectContaining({ id: 1, say: "goodPlan" })]);
    // The seat's reading changes when it returns with an older app: the other seat's picture says so, and the old app is sent no phrase.
    const old = await join("bob", code);
    expect((await old.until("joined")).room).not.toHaveProperty("talk");
    for (let wait = 0; wait < 100 && !alice.messages.some((message) => message.type === "room" && message.room.talk?.reads[1] === false); wait += 1) await new Promise((resolve) => setTimeout(resolve, 10));
    expect(alice.messages.some((message) => message.type === "room" && message.room.talk?.reads[1] === false)).toBe(true);
    alice.say({ type: "phrase", say: "thanks" });
    await alice.until("chat");
    expect(JSON.stringify(old.messages)).not.toContain('"say"');
  });
});

describe("the alarm", () => {
  it("deals when the count runs out, and not before, with the stamp in the room's picture", async () => {
    const { alice, code } = await opened();
    const bob = await join("bob", code);
    await bob.until("joined");
    alice.say({ type: "deck", deck: { heroes: ["a"] } });
    bob.say({ type: "deck", deck: { heroes: ["b"] } });
    alice.say({ type: "ready", ready: true });
    bob.say({ type: "ready", ready: true });
    for (let wait = 0; wait < 100 && !alice.messages.some((message) => message.type === "room" && message.room.dealAt !== undefined); wait += 1) await new Promise((resolve) => setTimeout(resolve, 10));
    const stamped = alice.messages.find((message) => message.type === "room" && message.room.dealAt !== undefined);
    expect(stamped).toBeDefined();
    expect(alice.messages.some((message) => message.type === "dealt")).toBe(false);
    // The real alarm rings at the stamp (three seconds).
    for (let wait = 0; wait < 500 && !alice.messages.some((message) => message.type === "dealt"); wait += 1) await new Promise((resolve) => setTimeout(resolve, 10));
    expect(alice.messages.some((message) => message.type === "dealt")).toBe(true);
    expect(bob.messages.some((message) => message.type === "dealt")).toBe(true);
  });

  it("deletes a room 30 days after its last move, with its stored data and its row", async () => {
    const { alice, bob, code } = await dealt();
    alice.say({ type: "intent", base: 0, id: "a1", intent: {} });
    await bob.until("entry");
    await runInDurableObject(stubOf(code), (_, state) => {
      const row = state.storage.sql.exec("SELECT value FROM meta WHERE key = 'head'").toArray()[0];
      const head = JSON.parse(String(row?.["value"])) as { lastMove: number };
      state.storage.sql.exec("UPDATE meta SET value = ? WHERE key = 'head'", JSON.stringify({ ...head, lastMove: Date.now() - ROOM_LIFETIME_MS - 1000 }));
    });
    await evictDurableObject(stubOf(code), { webSockets: "hibernate" });
    expect(await runDurableObjectAlarm(stubOf(code))).toBe(true);
    expect((await alice.untilClosed()).code).toBe(4009);
    expect((await env.DESK.snapshot()).deleted).toContain(code);
    const empty = await runInDurableObject(stubOf(code), (_, state) => Number(state.storage.sql.exec("SELECT COUNT(*) AS count FROM log").toArray()[0]?.["count"]));
    expect(empty).toBe(0);
  });

  it("closes a waiting room 30 minutes after its host left", async () => {
    const { alice, code } = await opened();
    const bob = await join("bob", code);
    await bob.until("joined");
    alice.close();
    await bob.until("presence");
    await runInDurableObject(stubOf(code), (_, state) => {
      const row = state.storage.sql.exec("SELECT value FROM meta WHERE key = 'head'").toArray()[0];
      const head = JSON.parse(String(row?.["value"])) as { hostAwaySince: number | null };
      if (head.hostAwaySince === null) throw new Error("the host's absence was not stored");
      state.storage.sql.exec("UPDATE meta SET value = ? WHERE key = 'head'", JSON.stringify({ ...head, hostAwaySince: Date.now() - 31 * 60 * 1000 }));
    });
    await evictDurableObject(stubOf(code), { webSockets: "hibernate" });
    expect(await runDurableObjectAlarm(stubOf(code))).toBe(true);
    expect((await bob.untilClosed()).code).toBe(4008);
    expect((await env.DESK.snapshot()).deleted).toContain(code);
  });
});
