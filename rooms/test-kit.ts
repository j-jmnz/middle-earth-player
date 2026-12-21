// What the room's tests share: a harness that feeds `step` inputs and collects its effects, a stand-in for the account server, a model of the storage that proves the store effects hold everything that must survive
// a sleep, and clients that read their messages. Not part of the Worker. The harness freezes every state it holds, so a step that changes one in place throws.
import { CHAT_BUFFER, ClientMessageSchema, PROTOCOL_VERSION, ServerMessageSchema, type BanNotice, type ChatEntry, type CloseReason, type ClientMessage, type Entry, type Json, type OpenSpec, type ServerMessage } from "../src/campaign/online/protocol/index.ts";
import { EMPTY_ROOM, step } from "./step.ts";
import type { ChatReportOut, Connection, Digest, Effect, Head, Redeemed, RedeemedChat, Result, RoomInput, RoomRow, RoomState, SeatDigests, StoreOp, WriteOutcome } from "./types.ts";

export const T0 = 1_700_000_000_000;
export const CODE = "AAAAAAAAAAAAAAAAAAAAAA";
export const SEED = 12345;

export function deepFreeze<T>(value: T): T {
  if (typeof value !== "object" || value === null || Object.isFrozen(value)) return value;
  Object.freeze(value);
  for (const child of Object.values(value)) deepFreeze(child);
  return value;
}

/** What storage holds, as the ops of `store` effects write it. The shell's SQL has the same meaning (rooms/storage.ts). */
export class StorageModel {
  head: Head | null = null;
  decks: [Json | null, Json | null] = [null, null];
  entries = new Map<number, Entry>();
  digests = new Map<string, Digest>();
  base: { n: number; state: Json } | null = null;
  chat: ChatEntry[] = [];

  apply(ops: StoreOp[]): void {
    for (const op of ops) {
      if (op.op === "head") this.head = op.head;
      else if (op.op === "deck") this.decks[op.seat] = op.deck;
      else if (op.op === "append") this.entries.set(op.entry.n, op.entry);
      else if (op.op === "check") this.entries.set(op.n, { ...this.entries.get(op.n)!, check: op.check });
      else if (op.op === "void") this.entries.set(op.n, { ...this.entries.get(op.n)!, void: true });
      else if (op.op === "digest") this.digests.set(`${op.n}:${op.seat}`, op.digest);
      else if (op.op === "dropDigest") this.dropDigests((n) => n === op.n);
      else if (op.op === "dropDigests") this.dropDigests((n) => n <= op.through);
      else if (op.op === "base") this.base = op.base;
      else if (op.op === "chat") this.chat = [...this.chat, op.message].slice(-CHAT_BUFFER);
      else if (op.op === "wipe") {
        this.head = null;
        this.decks = [null, null];
        this.entries.clear();
        this.digests.clear();
        this.base = null;
        this.chat = [];
      }
    }
  }

  private dropDigests(drop: (n: number) => boolean): void {
    for (const key of [...this.digests.keys()]) if (drop(Number(key.split(":")[0]))) this.digests.delete(key);
  }

  /** The state a woken object builds from storage and its sockets' attachments. */
  load(connections: Record<string, Connection>, alarmAt: number | null): RoomState {
    const pending: Record<number, SeatDigests> = {};
    for (const [key, digest] of this.digests) {
      const [n, seat] = key.split(":").map(Number) as [number, 0 | 1];
      pending[n] = { ...pending[n], [seat]: digest };
    }
    const log = [...this.entries.values()].sort((a, b) => a.n - b.n);
    return { head: this.head, decks: this.decks, log, base: this.base, chat: this.chat, pending, connections, rates: {}, alarmAt };
  }
}

export interface Client {
  name: string;
  publicId: string;
  socket: string;
  inbox: ServerMessage[];
  closed: CloseReason | null;
  /** Whether the client's last connection read the fixed phrases; a return keeps it. */
  phrases?: boolean;
}

export class Harness {
  room: RoomState = EMPTY_ROOM;
  now = T0;
  storage = new StorageModel();
  effects: Effect[] = [];
  rows: RoomRow[] = [];
  deletedRows: string[] = [];
  wrongCodes: string[] = [];
  /** Each fault report the room handed on, with the public id of the seat. */
  reports: { publicId: string; report: unknown }[] = [];
  counts: string[] = [];
  /** The rules each client accepted at the account server, their bans and the players they blocked, as the next ticket says (by name). */
  chatOf: Record<string, Partial<RedeemedChat>> = {};
  /** The ban the account server answers a check with, by name. */
  banOf: Record<string, BanNotice | null> = {};
  chatAccepts: string[] = [];
  chatChecks: string[] = [];
  chatReports: ChatReportOut[] = [];
  alarm: number | null = null;
  rowOutcome: WriteOutcome = { ok: true };
  /** Hold the account server's answers instead of giving them at once, so a test orders them. */
  hold = false;
  held: { socket: string; answer: Redeemed }[] = [];
  private clients = new Map<string, Client>();
  private tickets = new Map<string, Redeemed>();
  private ticketCount = 0;
  private socketCount = 0;
  private messageCount = 0;
  private checks = 0;
  /** Every input fed with the time it was fed at, so a test can replay the run through `step` alone. */
  trail: { input: RoomInput; now: number }[] = [];

  client(name: string): Client {
    const existing = this.clients.get(name);
    if (existing) return existing;
    const publicId = name.padEnd(22, "_").slice(0, 22);
    const made: Client = { name, publicId, socket: "", inbox: [], closed: null };
    this.clients.set(name, made);
    return made;
  }

  /** Feeds one input and applies its effects: the stores to the model, the sends to inboxes, the account server's answers as inputs. */
  feed(input: RoomInput): Result {
    this.trail.push({ input, now: this.now });
    // An alarm that rings is spent.
    if (input.type === "alarm") this.alarm = null;
    const out = step(deepFreeze(this.room), input, this.now);
    deepFreeze(out.room);
    this.room = out.room;
    this.effects.push(...out.effects);
    const followUps: RoomInput[] = [];
    for (const effect of out.effects) this.applyEffect(effect, followUps);
    this.check();
    for (const next of followUps) this.feed(next);
    return out;
  }

  private applyEffect(effect: Effect, followUps: RoomInput[]): void {
    if (effect.type === "store") this.storage.apply(effect.ops);
    else if (effect.type === "send") for (const socket of effect.to) this.byRoomSocket(socket)?.inbox.push(ServerMessageSchema.parse(JSON.parse(JSON.stringify(effect.message))));
    else if (effect.type === "close") {
      const client = this.byRoomSocket(effect.socket);
      if (client) client.closed = effect.reason;
    } else if (effect.type === "alarm") this.alarm = effect.at;
    else if (effect.type === "writeRow") {
      this.rows.push(effect.row);
      if (effect.reply) followUps.push({ type: "rowAnswer", code: effect.row.code, outcome: this.rowOutcome });
    } else if (effect.type === "deleteRow") this.deletedRows.push(effect.code);
    else if (effect.type === "wrongCode") this.wrongCodes.push(effect.publicId);
    else if (effect.type === "report") this.reports.push({ publicId: effect.publicId, report: effect.report });
    else if (effect.type === "count") this.counts.push(effect.metric);
    else if (effect.type === "chatAccept") this.chatAccepts.push(effect.publicId);
    else if (effect.type === "chatReport") this.chatReports.push(effect.report);
    else if (effect.type === "chatCheck") {
      this.chatChecks.push(effect.publicId);
      const name = [...this.clients.values()].find((client) => client.publicId === effect.publicId)?.name ?? "";
      followUps.push({ type: "chatBan", publicId: effect.publicId, ban: this.banOf[name] ?? null });
    }
    else if (effect.type === "redeem") {
      const answer = this.tickets.get(effect.ticket) ?? { ok: false as const, reason: "invalid" as const };
      if (this.hold) this.held.push({ socket: effect.socket, answer });
      else followUps.push({ type: "ticket", socket: effect.socket, answer });
    }
  }

  /** The state a sleep would leave must be the state in memory, for the parts that are stored. */
  private check(): void {
    const head = this.room.head;
    if (head && head.phase === "opening") return;
    const attachments: Record<string, Connection> = this.room.connections;
    const loaded = this.storage.load(attachments, this.room.alarmAt);
    // A long log is compared in full every 50th step and by its length and tail otherwise, so a game of thousands of entries does not cost a square.
    this.checks += 1;
    const whole = this.room.log.length <= 100 || this.checks % 50 === 0;
    const tail = (log: readonly Entry[]) => (whole ? log : [log.length, ...log.slice(-3)]);
    expectSame({ chat: loaded.chat, head: loaded.head, decks: loaded.decks, log: tail(loaded.log), base: loaded.base, pending: loaded.pending }, { chat: this.room.chat, head: this.room.head, decks: this.room.decks, log: tail(this.room.log), base: this.room.base, pending: this.room.pending });
  }

  private byRoomSocket(socket: string): Client | undefined {
    return [...this.clients.values()].find((client) => client.socket === socket);
  }

  /** Answers the held ticket answers in the order given (indexes of `held`). */
  release(...order: number[]): void {
    const held = this.held;
    this.held = [];
    for (const at of order) {
      const item = held[at];
      if (item) this.feed({ type: "ticket", socket: item.socket, answer: item.answer });
    }
  }

  ticketFor(client: Client, purpose: "open" | "join" | "watch", room: string | null = CODE): string {
    this.ticketCount += 1;
    const ticket = `ticket-${this.ticketCount}`;
    this.tickets.set(ticket, { ok: true, publicId: client.publicId, displayName: client.name, purpose, room: purpose === "open" ? null : room, chat: { accepted: false, ban: null, blocked: [], ...this.chatOf[client.name] } });
    return ticket;
  }

  /** A new socket of `client` is accepted and its first message sent. `open` makes it an open request. `counts: false` is a client built before the count (it asked without `counts=1`); `phrases: true` is a client that reads the fixed phrases (it asked with `phrases=1`); `results: true` one that tells the game's end (`results=1`); `burglar: true` one that reads `masterBurglar` (`burglar=1`); `mirror: true` one that reads a deck's `mirrorLog` (`mirror=1`); `resources: true` one that reads `RoomView.startingResources` (`resources=1`). */
  connect(client: Client, options: { open?: OpenSpec; ticket?: string; code?: string; protocol?: number; watch?: boolean; counts?: boolean; phrases?: boolean; results?: boolean; burglar?: boolean; mirror?: boolean; resources?: boolean } = {}): string {
    this.socketCount += 1;
    const socket = `s${this.socketCount}`;
    client.socket = socket;
    client.closed = null;
    client.phrases = options.phrases === true;
    const ticket = options.ticket ?? this.ticketFor(client, options.open ? "open" : options.watch ? "watch" : "join", options.code ?? CODE);
    this.feed({ type: "connect", socket, ticket, code: options.code ?? CODE, seed: options.open ? SEED : null, counts: options.counts !== false, phrases: options.phrases === true, results: options.results === true, burglar: options.burglar === true, mirror: options.mirror === true, resources: options.resources === true });
    this.say(client, { type: "hello", protocol: options.protocol ?? PROTOCOL_VERSION, ...(options.open ? { open: options.open } : {}) });
    return socket;
  }

  /** The client sends a message of the protocol; it must parse. */
  say(client: Client, message: ClientMessage): Result {
    ClientMessageSchema.parse(message);
    return this.sayText(client, JSON.stringify(message));
  }

  sayText(client: Client, text: string): Result {
    this.messageCount += 1;
    return this.feed({ type: "message", socket: client.socket, text });
  }

  /** The client's socket drops and it connects again: a new socket that has not resumed, with an empty inbox. */
  reconnect(client: Client): void {
    this.feed({ type: "closed", socket: client.socket });
    client.inbox.length = 0;
    this.connect(client, { phrases: client.phrases === true });
  }

  advance(ms: number): void {
    this.now += ms;
  }

  /** The count to the deal runs out: the clock moves to the stamp and the alarm rings. */
  deal(): void {
    const at = this.room.head?.dealAt;
    if (at == null) throw new Error("no count runs");
    this.now = Math.max(this.now, at);
    this.feed({ type: "alarm" });
  }

  /** Every message of a type a client received, newest last. */
  got<T extends ServerMessage["type"]>(client: Client, type: T): Extract<ServerMessage, { type: T }>[] {
    return client.inbox.filter((message): message is Extract<ServerMessage, { type: T }> => message.type === type);
  }

  last<T extends ServerMessage["type"]>(client: Client, type: T): Extract<ServerMessage, { type: T }> | undefined {
    return this.got(client, type).at(-1);
  }

  inbox(client: Client): ServerMessage[] {
    return client.inbox;
  }

  /** The reasons of the refusals a client got. */
  refusals(client: Client): string[] {
    return this.got(client, "refused").map((message) => message.reason);
  }
}

function expectSame(a: unknown, b: unknown): void {
  const left = JSON.stringify(a);
  const right = JSON.stringify(b);
  if (left !== right) throw new Error(`storage differs from the state:\n  stored ${left.slice(0, 400)}\n  state  ${right.slice(0, 400)}`);
}

export const SPEC: OpenSpec = { scenarioId: "a-journey-to-rhosgobel", difficulty: "Normal", engineVersion: 27, isPublic: false, announce: false, options: { openHands: false, spectators: false } };
export const DECK_A: Json = { heroes: ["a"] };
export const DECK_B: Json = { heroes: ["b"] };

/** Alice opens, Bob joins, both send a deck and are ready, Alice deals; both resumed from 0. Returns the clients. */
export function startedGame(options: { spec?: OpenSpec; spectator?: boolean; phrases?: readonly [boolean, boolean]; resources?: boolean } = {}): { h: Harness; alice: Client; bob: Client } {
  const h = new Harness();
  const alice = h.client("alice");
  const bob = h.client("bob");
  h.connect(alice, { open: options.spec ?? SPEC, phrases: options.phrases?.[0] === true, resources: options.resources === true });
  h.connect(bob, { phrases: options.phrases?.[1] === true, resources: options.resources === true });
  h.say(alice, { type: "deck", deck: DECK_A });
  h.say(bob, { type: "deck", deck: DECK_B });
  h.say(alice, { type: "ready", ready: true });
  h.say(bob, { type: "ready", ready: true });
  h.deal();
  h.say(alice, { type: "resume", last: 0, digest: null });
  h.say(bob, { type: "resume", last: 0, digest: null });
  return { h, alice, bob };
}

/** One entry's check from both seats: two equal digests. */
export const digestOf = (n: number, online = "00000000000000aa", table = 7): { n: number; online: string; table: number } => ({ n, online, table });
