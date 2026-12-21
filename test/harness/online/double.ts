// A room double for the online session's tests: the real pure room (`rooms/step.ts`, driven in memory through the room's own test harness) with a wire to each of two sessions that has a clock, a latency and
// the faults of a real network: a connection that is cut (what it carried is lost), a message that arrives twice, a message that arrives late. A drop is a cut because a socket cannot lose one message and keep the
// next. Time is virtual: the double advances it, feeds each session `tick` every second, and connects a cut session again after the link's own wait (`reconnectDelay`). Not part of the app.
import { ClientMessageSchema, type ClientMessage, type Deal, type OpenSpec, type ServerMessage } from "../../../src/campaign/online/protocol/index.ts";
import { reconnectDelay } from "../../../src/campaign/online/session/link.ts";
import { onlineStep, openSession } from "../../../src/campaign/online/session/step.ts";
import type { Effect, Input, Move, Session, SessionConfig } from "../../../src/campaign/online/session/types.ts";
import type { StoredCopy } from "../../../src/campaign/online/session/copy.ts";
import { DECK_A, DECK_B, CODE, Harness, SEED, T0, type Client } from "../../../rooms/test-kit.ts";

export interface Faults {
  /** The chance that a connection is cut in a step of the net, and that a message is lost with it. */
  cut: number;
  /** The chance that a message arrives twice. */
  repeat: number;
  /** The most a message is late, in ms. A message never passes an earlier one on the same wire. */
  delay: number;
}
export const NO_FAULTS: Faults = { cut: 0, repeat: 0, delay: 0 };

export function rng(seed: number): () => number {
  let state = (seed * 2654435761) >>> 0 || 1;
  // xorshift32: small, and the same on every run.
  return () => {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

/** One player: a session and what the app around it saw. */
export class Peer {
  session: Session;
  client: Client;
  /** Bumped at each connection: what a cut connection carried is dropped on arrival. */
  epoch = 0;
  connected = false;
  shown: Effect[] = [];
  notices: string[] = [];
  moves: Move[] = [];
  /** Every message the session sent on a connection that was open. */
  sent: ClientMessage[] = [];
  copy: StoredCopy | null = null;
  /** Every table the session showed, newest last. */
  tables: Session["shown"][] = [];
  /** The latest arrival at the room and at the client, so a wire stays in order. */
  lastToRoom = 0;
  lastToClient = 0;
  reconnectAt: number | null = null;
  /** The room closed the socket and the cut waits for the messages sent with it. */
  closing = false;
  attempt = 0;
  readonly name: string;
  constructor(name: string, session: Session, client: Client) {
    this.name = name;
    this.session = session;
    this.client = client;
  }
}

interface Event {
  at: number;
  seq: number;
  run: () => void;
}

export class Net {
  readonly h = new Harness();
  readonly peers: [Peer, Peer];
  /** Virtual ms since the start. */
  t = 0;
  private seq = 0;
  private events: Event[] = [];
  private socketCount = 100;
  random: () => number;
  faults: Faults = NO_FAULTS;
  /** Every cut, for a test that counts them. */
  cuts = 0;
  /** The spectators added with `watch`: sessions with no seat that follow the log. */
  readonly watchers: Peer[] = [];
  steps = 0;

  readonly spec: OpenSpec;
  /** Whether each seat's app reads the fixed phrases and what the table says after the game (it connects with `phrases=1`). Set before `start`. */
  phrases: readonly [boolean, boolean] = [false, false];
  /** Whether each seat's app tells the room how the game ended (it connects with `results=1`). Set before `start`. */
  results: readonly [boolean, boolean] = [false, false];

  constructor(configs: [SessionConfig, SessionConfig], spec: OpenSpec, seed = 1, copies: [StoredCopy | null, StoredCopy | null] = [null, null]) {
    this.spec = spec;
    this.random = rng(seed);
    const make = (name: string, config: SessionConfig, copy: StoredCopy | null): Peer => {
      const opened = openSession(config, copy ?? undefined);
      const peer = new Peer(name, opened.session, this.h.client(name));
      this.applyEffects(peer, opened.effects);
      return peer;
    };
    this.peers = [make("alice", { ...configs[0], openSpec: spec }, copies[0]), make("bob", configs[1], copies[1])];
  }

  get now(): number {
    return T0 + this.t;
  }

  private schedule(delay: number, run: () => void): void {
    this.seq += 1;
    this.events.push({ at: this.t + delay, seq: this.seq, run });
  }

  /** Runs every event due now, in order, and the ones they make, until none is due. */
  settle(limit = 200_000): void {
    for (let guard = 0; guard < limit; guard += 1) {
      const due = this.events.filter((event) => event.at <= this.t).sort((a, b) => a.at - b.at || a.seq - b.seq)[0];
      if (!due) return;
      this.events = this.events.filter((event) => event !== due);
      this.h.now = this.now;
      due.run();
    }
    throw new Error("The net did not settle");
  }

  /** Lets `ms` of virtual time pass in steps of 100 ms, with a tick for each session each second. */
  advance(ms: number): void {
    for (let spent = 0; spent < ms; spent += 100) {
      this.settle();
      this.t += 100;
      if (this.t % 1000 === 0) for (const peer of this.everyone) this.feed(peer, { type: "tick" });
      for (const peer of this.everyone) if (peer.reconnectAt !== null && peer.reconnectAt <= this.t) this.connect(peer);
      this.maybeCut();
      this.settle();
    }
  }

  private get everyone(): Peer[] {
    return [...this.peers, ...this.watchers];
  }

  private maybeCut(): void {
    if (this.faults.cut === 0) return;
    for (const peer of this.everyone) if (peer.connected && this.random() < this.faults.cut) this.cut(peer);
  }

  /** Feeds a session an input and applies what it asks for. */
  feed(peer: Peer, input: Input): void {
    this.steps += 1;
    const out = onlineStep(peer.session, input, this.now);
    peer.session = out.session;
    this.applyEffects(peer, out.effects);
  }

  private applyEffects(peer: Peer, effects: readonly Effect[]): void {
    for (const effect of effects) {
      if (effect.type === "send") this.toRoom(peer, effect.message);
      else if (effect.type === "close") this.cut(peer);
      else if (effect.type === "work") this.schedule(0, () => this.feed(peer, { type: "work", shouldYield: () => false }));
      else if (effect.type === "show") {
        peer.shown.push(effect);
        peer.tables.push(effect.state);
        peer.moves.push(...effect.moves);
      } else if (effect.type === "save") peer.copy = effect.copy;
      else if (effect.type === "notice") peer.notices.push(effect.text);
    }
  }

  private latency(last: number): number {
    const late = this.faults.delay === 0 ? 0 : Math.floor(this.random() * this.faults.delay);
    return Math.max(last, this.t + late) - this.t;
  }

  /** A message of a session to the room: parsed as the room would parse it, delayed, maybe repeated, lost when the connection is cut. */
  private toRoom(peer: Peer, message: ClientMessage): void {
    ClientMessageSchema.parse(JSON.parse(JSON.stringify(message)));
    if (!peer.connected) return;
    peer.sent.push(message);
    const epoch = peer.epoch;
    const text = JSON.stringify(message);
    const copies = this.random() < this.faults.repeat && message.type !== "hello" ? 2 : 1;
    for (let at = 0; at < copies; at += 1) {
      const delay = this.latency(peer.lastToRoom);
      peer.lastToRoom = this.t + delay;
      this.schedule(delay, () => {
        if (peer.epoch !== epoch || !peer.connected) return;
        this.h.sayText(peer.client, text);
        this.collect();
      });
    }
  }

  /** Moves what the room sent into each session's wire. */
  collect(): void {
    for (const peer of this.everyone) {
      const batch = peer.client.inbox.splice(0);
      for (const message of batch) this.toClient(peer, message);
      // The socket closes after the messages the room sent with the close (a refusal that names why), as on the wire.
      if (peer.client.closed !== null && peer.connected && !peer.closing) {
        peer.closing = true;
        const epoch = peer.epoch;
        this.schedule(Math.max(0, peer.lastToClient - this.t), () => {
          if (peer.epoch === epoch) this.cut(peer, false);
        });
      }
    }
  }

  private toClient(peer: Peer, message: ServerMessage): void {
    const epoch = peer.epoch;
    const copies = this.random() < this.faults.repeat ? 2 : 1;
    for (let at = 0; at < copies; at += 1) {
      const delay = this.latency(peer.lastToClient);
      peer.lastToClient = this.t + delay;
      this.schedule(delay, () => {
        if (peer.epoch !== epoch || !peer.connected) return;
        this.feed(peer, { type: "message", message });
        this.collect();
      });
    }
  }

  /** A connection opens: the room accepts the socket, and the session says hello. */
  connect(peer: Peer): void {
    peer.epoch += 1;
    peer.connected = true;
    peer.reconnectAt = null;
    peer.lastToRoom = this.t;
    peer.lastToClient = this.t;
    this.socketCount += 1;
    const socket = `s${this.socketCount}`;
    const opens = peer === this.peers[0] && this.h.room.head === null;
    peer.client.socket = socket;
    peer.client.closed = null;
    peer.client.inbox.length = 0;
    this.h.now = this.now;
    const ticket = this.h.ticketFor(peer.client, opens ? "open" : this.watchers.includes(peer) ? "watch" : "join", CODE);
    this.h.feed({ type: "connect", socket, ticket, code: CODE, seed: opens ? SEED : null, counts: true, phrases: this.phrases[peer === this.peers[0] ? 0 : 1], results: this.results[peer === this.peers[0] ? 0 : 1], resources: true });
    this.feed(peer, { type: "opened" });
    this.collect();
  }

  /** The connection is lost: what it carried is gone, the room sees the socket close, and the session connects again after the link's wait. */
  cut(peer: Peer, tellRoom = true): void {
    if (!peer.connected) return;
    this.cuts += 1;
    peer.connected = false;
    peer.closing = false;
    peer.epoch += 1;
    if (tellRoom && peer.client.socket) this.h.feed({ type: "closed", socket: peer.client.socket });
    peer.client.inbox.length = 0;
    this.feed(peer, { type: "closed" });
    peer.reconnectAt = this.t + reconnectDelay(peer.attempt, this.random);
    peer.attempt = peer.attempt < 8 ? peer.attempt + 1 : peer.attempt;
    this.collect();
  }

  /** The app opens again on this device from the copy it kept (`openSession`), with a new configuration; the connection is down until the link's wait ends. */
  reopen(peer: Peer, config: SessionConfig): void {
    this.cut(peer);
    const opened = openSession(config, peer.copy ?? undefined);
    peer.session = opened.session;
    peer.attempt = 0;
    peer.reconnectAt = this.t + 1000;
    this.applyEffects(peer, opened.effects);
    this.settle();
  }

  /** A spectator with a session of its own (`config`) connects with a watch ticket. */
  watch(name: string, config: SessionConfig): Peer {
    const peer = new Peer(name, openSession(config).session, this.h.client(name));
    this.watchers.push(peer);
    this.connect(peer);
    this.settle();
    return peer;
  }

  /** Both players join, send a deck, are ready and the room deals when its count runs out. */
  start(): void {
    for (const peer of this.peers) this.connect(peer);
    this.settle();
    const [alice, bob] = this.peers;
    this.say(alice, { type: "deck", deck: DECK_A });
    this.say(bob, { type: "deck", deck: DECK_B });
    this.say(alice, { type: "ready", ready: true });
    this.say(bob, { type: "ready", ready: true });
    this.h.deal();
    this.collect();
    this.settle();
  }

  /** A waiting-room message the sessions do not send (section 9's), straight to the room. */
  say(peer: Peer, message: ClientMessage): void {
    this.h.now = this.now;
    this.h.say(peer.client, message);
    this.collect();
  }

  /** The player's input to the session, and the net runs until nothing is due. */
  act(peer: Peer, input: Input): void {
    this.feed(peer, input);
    this.settle();
  }
}

export const DEAL = (seed = SEED): Deal => ({ decks: [DECK_A, DECK_B], seed });
