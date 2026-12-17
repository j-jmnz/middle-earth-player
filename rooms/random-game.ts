// Seeded random play against the room, shared by the invariant test and the storage test: legal and illegal messages in any order, with dropped sockets, resent messages, garbage and the passing of time.
import { DECK_A, Harness, SPEC, type Client } from "./test-kit.ts";
import type { ClientMessage } from "../src/campaign/online/protocol/index.ts";

function rng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NAMES = ["alice", "bob", "watcher", "carol"];
/** A digest of number n: the same for both seats unless `odd`, so most numbers settle and some are a difference. */
const digestWord = (n: number, odd: boolean): string => `00000000000000${odd ? "b" : "a"}${n % 10}`;

function randomMessage(random: () => number, h: Harness): ClientMessage | string {
  const int = (max: number) => Math.floor(random() * max);
  const last = h.room.log.length;
  const base = random() < 0.8 ? last : Math.max(0, last - int(3));
  const id = `id${int(40)}`;
  const n = Math.max(1, int(last + 2));
  const pick = int(23);
  switch (pick) {
    case 0:
      return { type: "deck", deck: random() < 0.5 ? DECK_A : { heroes: [`h${int(3)}`] } };
    case 1:
    case 2:
      return { type: "ready", ready: random() < 0.8 };
    case 3:
      return { type: "ready", ready: true };
    case 4:
      return { type: "resume", last: random() < 0.7 ? last : int(last + 3), digest: random() < 0.5 ? null : int(10) };
    case 5:
    case 6:
    case 7:
    case 8:
    case 21:
      return { type: "intent", base, id, intent: { k: int(5) } };
    case 9:
      return { type: "answers", base, items: Array.from({ length: 1 + int(4) }, (_, at) => ({ id: `${id}-${at}`, intent: at })) };
    case 10:
    case 11:
    case 12:
      return { type: "digest", world: random() < 0.3 ? `w${int(8) === 0 ? 1 : 0}` : undefined, items: [random() < 0.05 ? { n: last || 1, refused: true as const } : { n: last > 0 ? 1 + int(last) : 1, online: digestWord(n, random() < 0.04), table: 3 }] };
    case 13:
      return { type: "undo", base, id, takes: n, quiet: true };
    case 14:
      return { type: "option", base, id, option: random() < 0.5 ? "openHands" : "spectators", value: random() < 0.5 };
    case 15:
      return random() < 0.3 ? { type: "resign", base, id } : { type: "reply", base, id, proposal: n, ok: random() < 0.6 };
    case 16:
      return { type: "signal", n: last, data: random() < 0.5 ? { k: "v", l: `c:i${int(9)}`, p: null, o: random() < 0.5 ? "h:i1" : null, d: null } : { k: "p", at: `h:i${int(9)}` } };
    case 17:
      return { type: "repairDigest", item: { n: last > 0 ? 1 + int(last) : 1, online: digestWord(n, random() < 0.3), table: 3 } };
    case 18:
      return { type: "stateCopy", n: Math.min(n, last), state: { s: int(4) } };
    case 19:
      return { type: "stateCheck", n: int(last + 1), ok: random() < 0.7 };
    case 20:
      return { type: "stampReport", stamp: { engine: 27 + int(3), world: `w${int(2)}` }, clean: random() < 0.7 };
    default:
      return { type: "resume", last, digest: null };
  }
}

/** Plays `steps` random actions; `afterStep` runs after each (to check invariants or mirror the storage). */
export function playRandom(seed: number, steps: number, afterStep: (h: Harness) => void): Harness {
  const random = rng(seed);
  const int = (max: number) => Math.floor(random() * max);
  const h = new Harness();
  const clients = new Map<string, Client>(NAMES.map((name) => [name, h.client(name)]));
  const alice = clients.get("alice")!;
  h.connect(alice, { open: { ...SPEC, options: { openHands: random() < 0.5, spectators: random() < 0.6 } } });
  if (random() < 0.8) {
    // Most games are dealt first, so the random part plays a game.
    const bob = clients.get("bob")!;
    h.connect(bob);
    h.say(alice, { type: "deck", deck: DECK_A });
    h.say(bob, { type: "deck", deck: DECK_A });
    h.say(alice, { type: "ready", ready: true });
    h.say(bob, { type: "ready", ready: true });
    h.deal();
    h.say(alice, { type: "resume", last: 0, digest: null });
    h.say(bob, { type: "resume", last: 0, digest: null });
  }
  const sent = new Map<string, string>();
  for (let at = 0; at < steps; at += 1) {
    const client = clients.get(NAMES[int(NAMES.length)] ?? "alice")!;
    const live = client.socket !== "" && client.closed === null && h.room.connections[client.socket] !== undefined;
    const roll = random();
    const logBefore = h.room.log.length;
    const wasSpectator = (() => {
      const connection = h.room.connections[client.socket];
      return connection?.stage === "live" && connection.seat === null;
    })();
    if (roll < 0.1 || !live) {
      if (client.name === "alice" && alice.socket === "" ) h.connect(alice, { open: SPEC });
      else h.connect(client);
    } else if (roll < 0.16) h.feed({ type: "closed", socket: client.socket });
    else if (roll < 0.21 && sent.has(client.name)) h.sayText(client, sent.get(client.name) ?? "");
    else if (roll < 0.25) h.advance(int(4) === 0 ? 1000 * 60 * 60 : 300);
    else if (roll < 0.255) h.feed({ type: "account", publicId: client.publicId, reason: "signed_out" });
    else if (roll < 0.26) h.feed({ type: "alarm" });
    else if (roll < 0.28) h.sayText(client, random() < 0.5 ? "garbage {" : JSON.stringify({ type: "intent", base: "x" }));
    else if (roll < 0.36) {
      // Both seats report the same number, as two clients that reduced the same entry do.
      const n = h.room.log.length > 0 ? 1 + int(h.room.log.length) : 1;
      const item = random() < 0.2 ? { n, refused: true as const } : { n, online: digestWord(n, false), table: 3 };
      for (const name of ["alice", "bob"]) h.say(clients.get(name)!, { type: "digest", items: [item] });
    } else {
      const message = randomMessage(random, h);
      const text = typeof message === "string" ? message : JSON.stringify(message);
      sent.set(client.name, text);
      h.sayText(client, text);
      if (wasSpectator && h.room.log.length !== logBefore) throw new Error("a spectator wrote to the log");
    }
    if (at % 6 === 0) h.advance(1000);
    afterStep(h);
  }
  return h;
}

