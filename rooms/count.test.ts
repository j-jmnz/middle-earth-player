// The count before the deal (docs/architecture.md, Room server, The pure room): both seats ready stamp the room's deal time, the alarm deals at it, and a deck change, Wait, not ready or a leave stops it.
import { describe, expect, it } from "vitest";

import { DEAL_COUNT_MS } from "../src/campaign/online/protocol/index.ts";
import { CODE, DECK_A, DECK_B, Harness, SPEC, T0 } from "./test-kit.ts";
import { nextDeadline, onAlarm } from "./lifetime.ts";

function seated() {
  const h = new Harness();
  const alice = h.client("alice");
  const bob = h.client("bob");
  h.connect(alice, { open: SPEC });
  h.connect(bob);
  h.say(alice, { type: "deck", deck: DECK_A });
  h.say(bob, { type: "deck", deck: DECK_B });
  return { h, alice, bob };
}

const stampOf = (h: Harness, who: ReturnType<Harness["client"]>) => h.last(who, "room")?.room.dealAt;

describe("the count to the deal", () => {
  it("stamps the deal time when the second seat is ready, for both seats, and sets the alarm to it", () => {
    const { h, alice, bob } = seated();
    h.say(alice, { type: "ready", ready: true });
    expect(stampOf(h, alice)).toBeUndefined();
    h.advance(500);
    h.say(bob, { type: "ready", ready: true });
    expect(stampOf(h, alice)).toBe(T0 + 500 + DEAL_COUNT_MS);
    expect(stampOf(h, bob)).toBe(T0 + 500 + DEAL_COUNT_MS);
    expect(h.alarm).toBe(T0 + 500 + DEAL_COUNT_MS);
    expect(h.room.head?.phase).toBe("lobby");
  });

  it("deals at the stamp with the decks and the seed, and not before", () => {
    const { h, alice, bob } = seated();
    h.say(alice, { type: "ready", ready: true });
    h.say(bob, { type: "ready", ready: true });
    h.advance(DEAL_COUNT_MS - 1);
    h.feed({ type: "alarm" });
    expect(h.room.head?.phase).toBe("lobby");
    expect(h.alarm).toBe(T0 + DEAL_COUNT_MS);
    h.advance(1);
    h.feed({ type: "alarm" });
    expect(h.room.head?.phase).toBe("playing");
    expect(h.room.head?.dealAt).toBeUndefined();
    expect(h.last(bob, "dealt")?.deal).toEqual({ decks: [DECK_A, DECK_B], seed: 12345 });
    expect(h.last(alice, "room")?.room.phase).toBe("playing");
    expect(h.last(alice, "room")?.room.dealAt).toBeUndefined();
    expect(h.rows.at(-1)?.state).toBe("playing");
    expect(h.alarm).not.toBe(T0 + DEAL_COUNT_MS);
  });

  it("is stopped by Wait, not ready, and starts again when the player is ready again", () => {
    const { h, alice, bob } = seated();
    h.say(alice, { type: "ready", ready: true });
    h.say(bob, { type: "ready", ready: true });
    h.advance(1000);
    h.say(bob, { type: "ready", ready: false });
    expect(stampOf(h, alice)).toBeUndefined();
    expect(h.last(alice, "room")?.room.seats.map((seat) => seat.ready)).toEqual([true, false]);
    h.advance(DEAL_COUNT_MS);
    h.feed({ type: "alarm" });
    expect(h.room.head?.phase).toBe("lobby");
    h.say(bob, { type: "ready", ready: true });
    expect(stampOf(h, alice)).toBe(h.now + DEAL_COUNT_MS);
  });

  it("is stopped by a deck change, which clears both Ready marks", () => {
    const { h, alice, bob } = seated();
    h.say(alice, { type: "ready", ready: true });
    h.say(bob, { type: "ready", ready: true });
    h.say(bob, { type: "deck", deck: { heroes: ["b2"] } });
    expect(stampOf(h, alice)).toBeUndefined();
    expect(h.last(alice, "room")?.room.seats.map((seat) => seat.ready)).toEqual([false, false]);
    expect(h.room.head?.dealAt).toBeUndefined();
  });

  it("is stopped when the guest leaves or the host removes the guest", () => {
    for (const stop of ["leave", "remove"] as const) {
      const { h, alice, bob } = seated();
      h.say(alice, { type: "ready", ready: true });
      h.say(bob, { type: "ready", ready: true });
      h.say(stop === "leave" ? bob : alice, { type: stop });
      expect(h.room.head?.dealAt).toBeUndefined();
      expect(stampOf(h, alice)).toBeUndefined();
      h.advance(DEAL_COUNT_MS);
      h.feed({ type: "alarm" });
      expect(h.room.head?.phase).toBe("lobby");
    }
  });

  it("is cancelled when a seat's last socket closes, the other seat is told, and a return starts it again", () => {
    const { h, alice, bob } = seated();
    h.say(alice, { type: "ready", ready: true });
    h.say(bob, { type: "ready", ready: true });
    h.feed({ type: "closed", socket: bob.socket });
    expect(h.room.head?.dealAt).toBeUndefined();
    expect(stampOf(h, alice)).toBeUndefined();
    expect(h.last(alice, "room")?.room.seats.map((seat) => seat.connected)).toEqual([true, false]);
    h.advance(DEAL_COUNT_MS);
    h.feed({ type: "alarm" });
    expect(h.room.head?.phase).toBe("lobby");
    h.connect(bob);
    expect(h.room.head?.dealAt).toBe(h.now + DEAL_COUNT_MS);
    expect(stampOf(h, alice)).toBe(h.now + DEAL_COUNT_MS);
  });

  it("does not deal when the alarm rings with a seat away, and clears the stamp it kept", () => {
    const { h, alice, bob } = seated();
    h.say(alice, { type: "ready", ready: true });
    h.say(bob, { type: "ready", ready: true });
    const at = h.room.head?.dealAt ?? 0;
    // A stamp that outlived the connection: the alarm itself clears it and deals nothing.
    const gone = { ...h.room, connections: Object.fromEntries(Object.entries(h.room.connections).filter(([socket]) => socket !== bob.socket)) };
    const rung = onAlarm(gone, at);
    expect(rung.room.head?.phase).toBe("lobby");
    expect(rung.room.head?.dealAt).toBeUndefined();
    expect(rung.effects.some((effect) => effect.type === "send" && effect.message.type === "dealt")).toBe(false);
  });

  it("keeps the stamp when a repeated Ready arrives, and a repeated Ready changes nothing", () => {
    const { h, alice, bob } = seated();
    h.say(alice, { type: "ready", ready: true });
    h.say(bob, { type: "ready", ready: true });
    const stamp = h.room.head?.dealAt;
    h.advance(1000);
    h.say(bob, { type: "ready", ready: true });
    expect(h.room.head?.dealAt).toBe(stamp);
  });

  it("survives a sleep: the stamp is stored and the deadline is the nearest of the room's", () => {
    const { h, alice, bob } = seated();
    h.say(alice, { type: "ready", ready: true });
    h.say(bob, { type: "ready", ready: true });
    expect(h.storage.head?.dealAt).toBe(T0 + DEAL_COUNT_MS);
    expect(nextDeadline(h.room)).toBe(T0 + DEAL_COUNT_MS);
  });

});

// A client built before the count (released as v1.20.x) asked without `counts=1`: its strict schema does not know `dealAt`, and its host taps Deal.
describe("a client built before the count", () => {
  function legacy() {
    const h = new Harness();
    const alice = h.client("alice");
    const bob = h.client("bob");
    h.connect(alice, { open: { ...SPEC, options: { openHands: false, spectators: true } }, counts: false });
    h.connect(bob, { counts: false });
    h.say(alice, { type: "deck", deck: DECK_A });
    h.say(bob, { type: "deck", deck: DECK_B });
    return { h, alice, bob };
  }

  it("never gets dealAt in a room picture, in joined or in room, while a client that counts does", () => {
    const { h, alice, bob } = legacy();
    const carol = h.client("carol");
    h.say(alice, { type: "ready", ready: true });
    h.say(bob, { type: "ready", ready: true });
    expect(h.room.head?.dealAt).toBe(T0 + DEAL_COUNT_MS);
    for (const who of [alice, bob]) {
      expect(JSON.stringify(h.inbox(who))).not.toContain("dealAt");
      expect(h.last(who, "room")?.room.seats.map((seat) => seat.ready)).toEqual([true, true]);
    }
    h.connect(carol, { watch: true, counts: true });
    expect(h.last(carol, "joined")?.room.dealAt).toBe(T0 + DEAL_COUNT_MS);
    const dave = h.client("dave");
    h.connect(dave, { watch: true, counts: false });
    expect(JSON.stringify(h.inbox(dave))).not.toContain("dealAt");
  });

  it("deals at once when its host sends deal with both seats ready, and refuses before", () => {
    const { h, alice, bob } = legacy();
    h.say(alice, { type: "deal" });
    h.say(alice, { type: "ready", ready: true });
    h.say(alice, { type: "deal" });
    expect(h.refusals(alice)).toEqual(["not_both_ready", "not_both_ready"]);
    h.say(bob, { type: "ready", ready: true });
    h.say(bob, { type: "deal" });
    expect(h.refusals(bob)).toEqual(["not_host"]);
    h.say(alice, { type: "deal" });
    expect(h.room.head?.phase).toBe("playing");
    expect(h.room.head?.dealAt).toBeUndefined();
    expect(h.last(bob, "dealt")?.deal).toEqual({ decks: [DECK_A, DECK_B], seed: 12345 });
  });

  it("is dealt by the count too when its host does not tap Deal", () => {
    const { h, alice, bob } = legacy();
    h.say(alice, { type: "ready", ready: true });
    h.say(bob, { type: "ready", ready: true });
    h.deal();
    expect(h.room.head?.phase).toBe("playing");
    expect(h.last(alice, "dealt")).toBeDefined();
  });

  it("refuses deal with no deck", () => {
    const h = new Harness();
    const alice = h.client("alice");
    h.connect(alice, { open: SPEC });
    h.say(alice, { type: "deal" });
    expect(h.refusals(alice)).toEqual(["no_deck"]);
    expect(CODE).toBeTruthy();
  });
});
