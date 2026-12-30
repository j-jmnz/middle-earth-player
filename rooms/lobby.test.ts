// The waiting room's seats: the face a seat shows, Ready cleared by a changed deck, and the guest's Leave, the host's Remove and Close table (docs/architecture.md, Room server, Seats).
import { describe, expect, it } from "vitest";

import { MAX_MESSAGE_BYTES, WAITING_ROOM_MS } from "../src/campaign/online/protocol/index.ts";
import type { OpenSpec } from "../src/campaign/online/protocol/index.ts";
import { DECK_A, DECK_B, Harness, SPEC, startedGame } from "./test-kit.ts";

const FACE = { heroes: ["01001", "01002"], threat: 29, shared: [] };

function lobby() {
  const h = new Harness();
  const alice = h.client("alice");
  const bob = h.client("bob");
  h.connect(alice, { open: SPEC });
  h.connect(bob);
  return { h, alice, bob };
}

describe("the face of a seat", () => {
  it("is sent to both seats with the deck, and a changed face clears both Ready marks", () => {
    const { h, alice, bob } = lobby();
    h.say(alice, { type: "deck", deck: DECK_A, face: FACE });
    h.say(bob, { type: "deck", deck: DECK_B });
    h.say(alice, { type: "ready", ready: true });
    h.say(bob, { type: "ready", ready: true });
    expect(h.last(bob, "room")?.room.seats.map((seat) => seat.ready)).toEqual([true, true]);
    expect(h.last(bob, "room")?.room.seats[0]?.face).toEqual(FACE);
    expect(h.last(bob, "room")?.room.seats[1]?.face).toBeNull();
    h.say(alice, { type: "deck", deck: DECK_A, face: { ...FACE, threat: 30 } });
    expect(h.last(bob, "room")?.room.seats.map((seat) => seat.ready)).toEqual([false, false]);
    expect(h.last(bob, "room")?.room.seats[0]?.face?.threat).toBe(30);
  });

  it("is written to the account server's row with the options, the stamp and the announce choice, a public table only", () => {
    const h = new Harness();
    const alice = h.client("alice");
    h.connect(alice, { open: { ...SPEC, isPublic: true, announce: true, options: { openHands: true, spectators: false } } });
    h.say(alice, { type: "deck", deck: DECK_A, face: FACE });
    expect(h.rows.at(-1)).toMatchObject({ isPublic: true, announce: true, heroes: ["01001", "01002"], threat: 29, options: { openHands: true, spectators: false }, engine: SPEC.engineVersion });
    const quiet = new Harness();
    const bea = quiet.client("bea");
    quiet.connect(bea, { open: { ...SPEC, isPublic: false, announce: true } });
    expect(quiet.rows.at(-1)).toMatchObject({ isPublic: false, announce: false });
    // The room's picture tells both seats that the table is announced, so the waiting room can say the game is posted.
    expect(h.last(alice, "room")?.room.announce).toBe(true);
    expect(quiet.last(bea, "room")?.room.announce).toBeUndefined();
  });

  it("is refused when it is not a face", () => {
    const { h, alice } = lobby();
    h.sayText(alice, JSON.stringify({ type: "deck", deck: DECK_A, face: { heroes: [], threat: 1, shared: [] } }));
    expect(h.refusals(alice)).toEqual(["bad_message"]);
  });
});

describe("the table's Open hands option", () => {
  it("is in the picture of both seats, as the host opened it", () => {
    const h = new Harness();
    const alice = h.client("alice");
    const bob = h.client("bob");
    h.connect(alice, { open: { ...SPEC, options: { openHands: true, spectators: false } } });
    h.connect(bob);
    h.say(bob, { type: "deck", deck: DECK_B });
    expect(h.last(alice, "room")?.room.options).toEqual({ openHands: true, spectators: false });
    expect(h.last(bob, "room")?.room.options).toEqual({ openHands: true, spectators: false });
  });

  it("is off when an older client opens with no options", () => {
    const h = new Harness();
    const alice = h.client("alice");
    const bob = h.client("bob");
    const { options: _options, ...bare } = SPEC;
    h.connect(alice, { open: bare as OpenSpec });
    h.connect(bob);
    h.say(bob, { type: "deck", deck: DECK_B });
    expect(h.last(alice, "room")?.room.options).toEqual({ openHands: false, spectators: false });
    expect(h.last(bob, "room")?.room.options).toEqual({ openHands: false, spectators: false });
  });
});

describe("the whole deck a face shows", () => {
  const CARDS: [string, number][] = [["01010", 3], ["01011", 2]];

  it("goes to the other seat when the table has Open hands on, and a changed deck clears Ready as any face does", () => {
    const h = new Harness();
    const alice = h.client("alice");
    const bob = h.client("bob");
    h.connect(alice, { open: { ...SPEC, options: { openHands: true, spectators: false } } });
    h.connect(bob);
    h.say(alice, { type: "deck", deck: DECK_A, face: { ...FACE, cards: CARDS } });
    expect(h.last(bob, "room")?.room.seats[0]?.face?.cards).toEqual(CARDS);
    h.say(alice, { type: "ready", ready: true });
    h.say(alice, { type: "deck", deck: DECK_A, face: { ...FACE, cards: CARDS } });
    expect(h.last(bob, "room")?.room.seats[0]?.ready).toBe(true);
    h.say(alice, { type: "deck", deck: DECK_A, face: { ...FACE, cards: [["01010", 1]] } });
    expect(h.last(bob, "room")?.room.seats[0]?.ready).toBe(false);
  });

  it("is dropped by the room when Open hands is off, so the other seat sees the face and no cards", () => {
    const { h, alice, bob } = lobby();
    h.say(alice, { type: "deck", deck: DECK_A, face: { ...FACE, cards: CARDS } });
    expect(h.last(bob, "room")?.room.seats[0]?.face).toEqual(FACE);
    expect(h.last(alice, "room")?.room.seats[0]?.face).toEqual(FACE);
  });

  it("is refused when it is not a list of codes with copies", () => {
    const h = new Harness();
    const alice = h.client("alice");
    h.connect(alice, { open: { ...SPEC, options: { openHands: true, spectators: false } } });
    h.sayText(alice, JSON.stringify({ type: "deck", deck: DECK_A, face: { ...FACE, cards: [["01010", 0]] } }));
    h.sayText(alice, JSON.stringify({ type: "deck", deck: DECK_A, face: { ...FACE, cards: [["bad code", 1]] } }));
    expect(h.refusals(alice)).toEqual(["bad_message", "bad_message"]);
  });
});

describe("Leave, Remove and Close table", () => {
  it("lets the guest leave: the seat is free, the host's Ready is cleared and the guest's socket closes with `left`", () => {
    const { h, alice, bob } = lobby();
    h.say(alice, { type: "deck", deck: DECK_A });
    h.say(bob, { type: "deck", deck: DECK_B });
    h.say(alice, { type: "ready", ready: true });
    h.say(bob, { type: "leave" });
    expect(bob.closed).toBe("left");
    expect(h.last(alice, "room")?.room.seats).toHaveLength(1);
    expect(h.last(alice, "room")?.room.seats[0]?.ready).toBe(false);
    expect(h.rows.at(-1)?.state).toBe("open");
    expect(h.room.decks[1]).toBeNull();
    // The seat is free for the next account to join.
    const cleo = h.client("cleo");
    h.connect(cleo);
    expect(h.last(cleo, "joined")?.you).toMatchObject({ role: "seat", seat: 1 });
  });

  it("lets the host remove the guest: the guest's socket closes with `removed`", () => {
    const { h, alice, bob } = lobby();
    h.say(alice, { type: "remove" });
    expect(bob.closed).toBe("removed");
    expect(alice.closed).toBeNull();
    expect(h.last(alice, "room")?.room.seats).toHaveLength(1);
  });

  it("refuses Remove from the guest, Leave from the host and Remove with no guest", () => {
    const { h, alice, bob } = lobby();
    h.say(bob, { type: "remove" });
    expect(h.refusals(bob)).toEqual(["not_host"]);
    h.say(alice, { type: "leave" });
    expect(h.refusals(alice)).toEqual(["not_allowed"]);
    h.say(bob, { type: "leave" });
    h.say(alice, { type: "remove" });
    expect(h.refusals(alice)).toEqual(["not_allowed", "no_change"]);
  });

  it("closes the waiting room for the host only: every socket closes and the room and its row are deleted", () => {
    const { h, alice, bob } = lobby();
    h.say(bob, { type: "closeTable" });
    expect(h.refusals(bob)).toEqual(["not_host"]);
    h.say(alice, { type: "closeTable" });
    expect(alice.closed).toBe("closed");
    expect(bob.closed).toBe("closed");
    expect(h.deletedRows).toHaveLength(1);
    expect(h.room.head).toBeNull();
  });

  it("lets the host close a dealt table while no move was made on it, and nobody after a move", () => {
    const fresh = startedGame();
    fresh.h.say(fresh.bob, { type: "closeTable" });
    expect(fresh.h.refusals(fresh.bob)).toEqual(["not_host"]);
    fresh.h.say(fresh.alice, { type: "closeTable" });
    expect([fresh.alice.closed, fresh.bob.closed]).toEqual(["closed", "closed"]);
    expect(fresh.h.deletedRows).toHaveLength(1);
    expect(fresh.h.room.head).toBeNull();
    // No move, no game: the stats server is told nothing.
    expect(fresh.h.effects.filter((effect) => effect.type === "end")).toEqual([]);

    const moved = startedGame();
    moved.h.say(moved.alice, { type: "intent", id: "a-1", base: 0, intent: { type: "Keep" } });
    moved.h.say(moved.alice, { type: "closeTable" });
    expect(moved.h.refusals(moved.alice)).toEqual(["started"]);
    expect(moved.h.room.head?.phase).toBe("playing");
  });

  it("refuses to leave or remove once the game is dealt", () => {
    const h = new Harness();
    const alice = h.client("alice");
    const bob = h.client("bob");
    h.connect(alice, { open: SPEC });
    h.connect(bob);
    h.say(alice, { type: "deck", deck: DECK_A });
    h.say(bob, { type: "deck", deck: DECK_B });
    h.say(alice, { type: "ready", ready: true });
    h.say(bob, { type: "ready", ready: true });
    h.deal();
    h.say(bob, { type: "leave" });
    h.say(alice, { type: "remove" });
    expect(h.refusals(bob)).toEqual(["started"]);
    expect(h.refusals(alice)).toEqual(["started"]);
  });
});

describe("a host the room itself drops", () => {
  // Every path that drops the host's live socket starts the waiting room's 30 minutes, not only a socket that closed.
  const cases: [string, (h: Harness, alice: ReturnType<Harness["client"]>) => void, string][] = [
    ["a frame over the size limit", (h, alice) => h.sayText(alice, "x".repeat(MAX_MESSAGE_BYTES + 1)), "too_big"],
    ["a frame that is not JSON", (h, alice) => h.sayText(alice, "{not json"), "bad_message"],
    ["a sign-out of the account", (h, alice) => h.feed({ type: "account", publicId: alice.publicId, reason: "signed_out" }), "signed_out"],
    ["a ban of the account", (h, alice) => h.feed({ type: "account", publicId: alice.publicId, reason: "banned" }), "banned"],
  ];
  for (const [name, drop, reason] of cases) {
    it(`closes the room 30 minutes after ${name}`, () => {
      const { h, alice } = lobby();
      drop(h, alice);
      expect(alice.closed).toBe(reason);
      expect(h.room.head?.hostAwaySince).toBe(h.now);
      expect(h.alarm).toBe(h.now + WAITING_ROOM_MS);
      expect(h.rows.at(-1)?.hostConnected).toBe(false);
      h.advance(WAITING_ROOM_MS);
      h.feed({ type: "alarm" });
      expect(h.room.head).toBeNull();
    });
  }
});
