// How a dealt game's end reaches the stats server (docs/architecture.md, Room server, Game ends): a seat's result, an agreed resign, a stop, a taken or ended seat and an abandoned room each tell one record, the
// first end only, with no room code, account or time of day; a waiting room that never dealt tells nothing, and only a client that asked with `results=1` reads `RoomView.results`.
import { describe, expect, it } from "vitest";

import { ROOM_LIFETIME_MS } from "../src/campaign/online/protocol/index.ts";
import { endRecord } from "./ends.ts";
import { Harness, SPEC, T0, digestOf, startedGame } from "./test-kit.ts";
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
