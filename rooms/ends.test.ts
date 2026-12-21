// How a dealt game's end reaches the stats server (docs/architecture.md, Room server, Game ends): a seat's result, an agreed resign, a stop, a taken or ended seat and an abandoned room each tell one record, the
// first end only, with no room code, account or time of day; a waiting room that never dealt tells nothing, and only a client that asked with `results=1` reads `RoomView.results`.
import { describe, expect, it } from "vitest";

import { ROOM_LIFETIME_MS, type Json } from "../src/campaign/online/protocol/index.ts";
import { endRecord } from "./ends.ts";
import { DECK_B, Harness, SPEC, T0, digestOf, startedGame, type Client } from "./test-kit.ts";
import type { Head, OnlineEnd } from "./types.ts";

const MINUTE = 60_000;
const endsOf = (h: Harness): OnlineEnd[] => h.effects.flatMap((effect) => (effect.type === "end" ? [effect.end] : []));
const day = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

describe("a seat's result", () => {
  it("tells the first seat's won or lost with its cause, round and play time, once", () => {
    const { h, alice, bob } = startedGame();
    h.advance(42 * MINUTE);
    h.say(bob, { type: "result", result: "lost", cause: "threat", rounds: 9 });
    h.say(alice, { type: "result", result: "lost", cause: "threat", rounds: 9 });
    expect(h.refusals(alice)).toEqual(["no_change"]);
    expect(endsOf(h)).toEqual([{ day: day(h.now), scenarioId: SPEC.scenarioId, difficulty: "Normal", isPublic: false, end: "lost", cause: "threat", rounds: 9, minutes: 40 }]);
    // A later resign does not tell a second end.
    h.say(alice, { type: "resign", base: 0, id: "r1" });
    h.say(bob, { type: "reply", base: 1, id: "r2", proposal: 1, ok: true });
    expect(endsOf(h)).toHaveLength(1);
  });

  it("is refused from a spectator and before the deal, and keeps the head's mark through a sleep", () => {
    const spec = { ...SPEC, options: { openHands: false, spectators: true } };
    const { h, alice } = startedGame({ spec });
    const eve = h.client("eve");
    h.connect(eve);
    h.say(eve, { type: "result", result: "won", cause: null, rounds: 3 });
    expect(h.refusals(eve)).toEqual(["spectator"]);
    h.say(alice, { type: "result", result: "won", cause: null, rounds: 3 });
    expect(h.room.head?.told).toBe(true);
    // The record carries the seat's word; the head keeps no copy of it.
    expect(h.room.head?.result).toBeUndefined();
    const waiting = new Harness();
    const cleo = waiting.client("cleo");
    waiting.connect(cleo, { open: SPEC });
    waiting.say(cleo, { type: "result", result: "won", cause: null, rounds: 3 });
    expect(waiting.refusals(cleo)).toEqual(["not_started"]);
    expect(endsOf(waiting)).toEqual([]);
  });
});

describe("the ends the room sees", () => {
  it("drops the loss's word of a won result", () => {
    const { h, alice } = startedGame();
    h.say(alice, { type: "result", result: "won", cause: "threat", rounds: 5 });
    expect(endsOf(h)[0]?.cause).toBeNull();
  });

  it("tells an agreed resign", () => {
    const { h, alice, bob } = startedGame();
    h.say(alice, { type: "resign", base: 0, id: "r1" });
    expect(endsOf(h)).toEqual([]);
    h.say(bob, { type: "reply", base: 1, id: "r2", proposal: 1, ok: true });
    expect(endsOf(h).map((end) => end.end)).toEqual(["resigned"]);
  });

  it("tells a stopped table, and nothing more when both seats go on alone", () => {
    const { h, alice, bob } = startedGame();
    h.say(alice, { type: "intent", base: 0, id: "a1", intent: {} });
    h.say(alice, { type: "digest", world: "w1", items: [digestOf(1)] });
    h.say(bob, { type: "digest", world: "w2", items: [digestOf(1)] });
    expect(h.last(alice, "stopped")?.reason).toBe("world");
    expect(endsOf(h).map((end) => end.end)).toEqual(["stopped"]);
    h.say(alice, { type: "continueAlone" });
    h.say(bob, { type: "continueAlone" });
    expect(h.room.head).toBeNull();
    expect(endsOf(h).map((end) => end.end)).toEqual(["stopped"]);
  });

  it("tells a taken seat and an ended table", () => {
    const taken = startedGame();
    taken.h.say(taken.alice, { type: "giveSeat" });
    taken.h.say(taken.bob, { type: "takeSeat" });
    expect(endsOf(taken.h).map((end) => end.end)).toEqual(["taken"]);
    const ended = startedGame();
    ended.h.say(ended.alice, { type: "giveSeat" });
    ended.h.say(ended.bob, { type: "endTable" });
    expect(endsOf(ended.h).map((end) => end.end)).toEqual(["ended"]);
  });

  it("tells a room deleted 30 days after its last move as abandoned, on the day of that move, with no play time", () => {
    const { h } = startedGame();
    const last = h.room.head?.lastMove ?? 0;
    h.advance(ROOM_LIFETIME_MS + 1);
    h.feed({ type: "alarm" });
    expect(endsOf(h)).toEqual([{ day: day(last), scenarioId: SPEC.scenarioId, difficulty: "Normal", isPublic: false, end: "abandoned", cause: null, rounds: null, minutes: null }]);
  });

  it("tells nothing for a waiting room that closes", () => {
    const h = new Harness();
    const alice = h.client("alice");
    h.connect(alice, { open: SPEC });
    h.say(alice, { type: "closeTable" });
    h.advance(ROOM_LIFETIME_MS + 1);
    expect(endsOf(h)).toEqual([]);
  });

  it("rounds the play time to five minutes and holds it under the stats server's bound", () => {
    const head = { scenarioId: "s", difficulty: null, isPublic: true, dealtAt: T0, lastMove: T0 } as unknown as Head;
    expect(endRecord(head, "stopped", T0 + 12 * MINUTE).minutes).toBe(10);
    expect(endRecord(head, "stopped", T0 + 13 * MINUTE).minutes).toBe(15);
    expect(endRecord(head, "stopped", T0 + 400 * 24 * 60 * MINUTE).minutes).toBe(60 * 24 * 60);
  });
});

describe("RoomView.results", () => {
  it("goes only to a client that asked with `results=1`", () => {
    const h = new Harness();
    const alice = h.client("alice");
    const bob = h.client("bob");
    h.connect(alice, { open: SPEC, results: true });
    h.connect(bob);
    h.say(alice, { type: "ready", ready: false });
    expect(h.last(alice, "room")?.room.results).toBe(true);
    expect(h.last(bob, "room")?.room.results).toBeUndefined();
  });
});

describe("RoomView.burglar (503071:A:2)", () => {
  it("goes only to a client that asked with `burglar=1`, and says which seats read a deck's masterBurglar", () => {
    const h = new Harness();
    const alice = h.client("alice");
    const bob = h.client("bob");
    h.connect(alice, { open: SPEC, burglar: true });
    h.connect(bob);
    h.say(alice, { type: "ready", ready: false });
    expect(h.last(alice, "room")?.room.burglar).toEqual([true, false]);
    expect(h.last(bob, "room")?.room.burglar).toBeUndefined();
  });
});

describe("a deal that holds masterBurglar", () => {
  const BURGLAR: Json = { heroes: ["a"], masterBurglar: "a" };
  const WATCHED = { ...SPEC, options: { openHands: false, spectators: true } };
  function table(): { h: Harness; alice: Client; bob: Client } {
    const h = new Harness();
    const alice = h.client("alice");
    const bob = h.client("bob");
    h.connect(alice, { open: WATCHED, burglar: true });
    h.connect(bob, { burglar: true });
    h.say(alice, { type: "deck", deck: BURGLAR });
    h.say(bob, { type: "deck", deck: DECK_B });
    return { h, alice, bob };
  }
  const start = (h: Harness, alice: Client, bob: Client): void => {
    h.say(alice, { type: "ready", ready: true });
    h.say(bob, { type: "ready", ready: true });
    h.deal();
  };

  it("sends a spectator that watches without the word the update-needed refusal, and the deal to one with it", () => {
    const { h, alice, bob } = table();
    const old = h.client("old");
    const fresh = h.client("fresh");
    h.connect(old, { watch: true });
    h.connect(fresh, { watch: true, burglar: true });
    start(h, alice, bob);
    expect(h.got(old, "dealt")).toHaveLength(0);
    expect(h.got(old, "refused")).toEqual([{ type: "refused", reason: "protocol", update: "app" }]);
    expect(old.closed).toBe("protocol");
    expect(h.got(fresh, "dealt")).toHaveLength(1);
    expect(fresh.closed).toBeNull();
  });

  it("does the same for a late spectator's joined and for a seat that comes back without the word", () => {
    const { h, alice, bob } = table();
    start(h, alice, bob);
    const old = h.client("old");
    const fresh = h.client("fresh");
    h.connect(old, { watch: true });
    h.connect(fresh, { watch: true, burglar: true });
    expect(h.got(old, "joined")).toHaveLength(0);
    expect(h.refusals(old)).toEqual(["protocol"]);
    expect(old.closed).toBe("protocol");
    expect(h.last(fresh, "joined")?.deal).not.toBeNull();
    h.reconnect(bob);
    expect(h.got(bob, "joined")).toHaveLength(0);
    expect(h.refusals(bob)).toEqual(["protocol"]);
    expect(bob.closed).toBe("protocol");
  });

  it("sends a deal with no such field to a client without the word", () => {
    const { h, alice, bob } = startedGame();
    h.reconnect(bob);
    expect(h.last(bob, "joined")?.deal).not.toBeNull();
    expect(alice.closed).toBeNull();
  });
});

describe("RoomView.mirror and a deal that holds mirrorLog", () => {
  const LOG: Json = { heroes: ["a"], mirrorLog: { "505043": ["505011"] } };
  const WATCHED = { ...SPEC, options: { openHands: false, spectators: true } };

  it("goes only to a client that asked with `mirror=1`, and says which seats read a deck's mirrorLog", () => {
    const h = new Harness();
    const alice = h.client("alice");
    const bob = h.client("bob");
    h.connect(alice, { open: SPEC, mirror: true });
    h.connect(bob);
    h.say(alice, { type: "ready", ready: false });
    expect(h.last(alice, "room")?.room.mirror).toEqual([true, false]);
    expect(h.last(bob, "room")?.room.mirror).toBeUndefined();
  });

  it("sends a spectator without the word the update-needed refusal, and the deal to one with it", () => {
    const h = new Harness();
    const alice = h.client("alice");
    const bob = h.client("bob");
    h.connect(alice, { open: WATCHED, mirror: true });
    h.connect(bob, { mirror: true });
    h.say(alice, { type: "deck", deck: LOG });
    h.say(bob, { type: "deck", deck: DECK_B });
    const old = h.client("old");
    const fresh = h.client("fresh");
    h.connect(old, { watch: true, burglar: true });
    h.connect(fresh, { watch: true, mirror: true });
    h.say(alice, { type: "ready", ready: true });
    h.say(bob, { type: "ready", ready: true });
    h.deal();
    expect(h.got(old, "dealt")).toHaveLength(0);
    expect(h.got(old, "refused")).toEqual([{ type: "refused", reason: "protocol", update: "app" }]);
    expect(old.closed).toBe("protocol");
    expect(h.got(fresh, "dealt")).toHaveLength(1);
    expect(fresh.closed).toBeNull();
  });
});
