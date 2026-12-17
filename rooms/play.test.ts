// The waiting room and the game's log: deck and Ready, the deal, intents, automatic answers, resume in pages, Undo, proposals, options and the room's lifetime (docs/architecture.md, Room server).
import { DEAL_COUNT_MS, MAX_LOG_ENTRIES, PAGE_ENTRIES, ROOM_LIFETIME_MS } from "../src/campaign/online/protocol/index.ts";
import { describe, expect, it } from "vitest";

import { CODE, DECK_A, DECK_B, Harness, SEED, SPEC, startedGame, T0 } from "./test-kit.ts";

function lobby(spec = SPEC) {
  const h = new Harness();
  const alice = h.client("alice");
  const bob = h.client("bob");
  h.connect(alice, { open: spec });
  h.connect(bob);
  return { h, alice, bob };
}

describe("the waiting room", () => {
  it("clears both Ready marks when a deck changes and deals only when both are ready, after the count", () => {
    const { h, alice, bob } = lobby();
    h.say(alice, { type: "ready", ready: true });
    expect(h.refusals(alice)).toEqual(["no_deck"]);
    h.say(alice, { type: "deck", deck: DECK_A });
    h.say(bob, { type: "deck", deck: DECK_B });
    h.say(alice, { type: "ready", ready: true });
    expect(h.room.head?.dealAt).toBeUndefined();
    h.say(bob, { type: "ready", ready: true });
    expect(h.last(alice, "room")?.room.seats.map((seat) => seat.ready)).toEqual([true, true]);
    h.say(bob, { type: "deck", deck: { heroes: ["b2"] } });
    expect(h.last(alice, "room")?.room.seats.map((seat) => seat.ready)).toEqual([false, false]);
    h.say(bob, { type: "deck", deck: { heroes: ["b2"] } });
    h.say(alice, { type: "ready", ready: true });
    h.say(bob, { type: "ready", ready: true });
    h.deal();
    expect(h.last(bob, "dealt")?.deal).toEqual({ decks: [DECK_A, { heroes: ["b2"] }], seed: SEED });
    expect(h.last(alice, "dealt")?.deal.seed).toBe(SEED);
    expect(h.rows.at(-1)?.state).toBe("playing");
    h.say(alice, { type: "deck", deck: DECK_B });
    expect(h.refusals(alice).at(-1)).toBe("started");
  });

  it("never sends a deck before the deal", () => {
    const { h, alice, bob } = lobby();
    h.say(alice, { type: "deck", deck: { secret: "alice-deck" } });
    expect(JSON.stringify(bob.inbox)).not.toContain("alice-deck");
    expect(h.last(bob, "room")?.room.seats[0]?.hasDeck).toBe(true);
  });

  it("gives a late joiner the deal in joined", () => {
    const { h, alice, bob } = startedGame({ spec: { ...SPEC, options: { openHands: false, spectators: true } } });
    const watcher = h.client("watcher");
    h.connect(watcher);
    expect(h.last(watcher, "joined")?.deal).toEqual({ decks: [DECK_A, DECK_B], seed: SEED });
    expect(alice.inbox.length).toBeGreaterThan(0);
    expect(bob.inbox.length).toBeGreaterThan(0);
  });
});

describe("intents", () => {
  it("numbers an intent on the current number, stamps its seat and sends it to everyone who follows the log", () => {
    const { h, alice, bob } = startedGame();
    h.say(alice, { type: "intent", base: 0, id: "a1", intent: { type: "Pass" } });
    h.say(bob, { type: "intent", base: 1, id: "b1", intent: { type: "Pass", x: [1, 2] } });
    expect(h.got(alice, "entry").map((message) => message.entry)).toEqual([
      { kind: "intent", n: 1, seat: 0, id: "a1", intent: { type: "Pass" } },
      { kind: "intent", n: 2, seat: 1, id: "b1", intent: { type: "Pass", x: [1, 2] } },
    ]);
    expect(h.got(bob, "entry")).toHaveLength(2);
  });

  it("refuses and drops an intent on another number, a spectator's intent and an intent before the deal", () => {
    const { h, alice, bob } = startedGame({ spec: { ...SPEC, options: { openHands: false, spectators: true } } });
    h.say(alice, { type: "intent", base: 0, id: "a1", intent: {} });
    h.say(bob, { type: "intent", base: 0, id: "b1", intent: {} });
    expect(h.last(bob, "refused")).toEqual({ type: "refused", reason: "stale", id: "b1" });
    const watcher = h.client("watcher");
    h.connect(watcher);
    h.say(watcher, { type: "resume", last: 0, digest: null });
    h.say(watcher, { type: "intent", base: 1, id: "w1", intent: {} });
    expect(h.last(watcher, "refused")?.reason).toBe("spectator");
    expect(h.room.log).toHaveLength(1);
    expect(h.counts.filter((metric) => metric === "refused")).toHaveLength(2);
    const early = lobby();
    early.h.say(early.alice, { type: "intent", base: 0, id: "e1", intent: {} });
    expect(early.h.last(early.alice, "refused")?.reason).toBe("not_started");
  });

  it("answers an id the log holds with its entry and stores it once", () => {
    const { h, alice, bob } = startedGame();
    h.say(alice, { type: "intent", base: 0, id: "a1", intent: { n: 1 } });
    h.say(alice, { type: "intent", base: 0, id: "a1", intent: { n: 1 } });
    expect(h.room.log).toHaveLength(1);
    expect(h.got(alice, "entry")).toHaveLength(2);
    expect(h.got(bob, "entry")).toHaveLength(1);
    h.say(bob, { type: "intent", base: 1, id: "a1", intent: {} });
    expect(h.last(bob, "refused")?.reason).toBe("stale");
  });

  it("takes a run of automatic answers, each on the next number, and answers a resent run again", () => {
    const { h, alice, bob } = startedGame();
    h.say(alice, { type: "intent", base: 0, id: "a1", intent: {} });
    h.say(bob, { type: "answers", base: 1, items: [{ id: "r1", intent: { k: 1 } }, { id: "r2", intent: { k: 2 } }, { id: "r3", intent: { k: 3 } }] });
    expect(h.room.log.map((entry) => [entry.n, entry.seat])).toEqual([[1, 0], [2, 1], [3, 1], [4, 1]]);
    h.say(bob, { type: "answers", base: 1, items: [{ id: "r1", intent: { k: 1 } }, { id: "r2", intent: { k: 2 } }, { id: "r3", intent: { k: 3 } }] });
    expect(h.room.log).toHaveLength(4);
    expect(h.got(bob, "entry").filter((message) => message.entry.id === "r2")).toHaveLength(2);
    h.say(bob, { type: "answers", base: 1, items: [{ id: "r3", intent: {} }, { id: "r4", intent: {} }] });
    expect(h.last(bob, "refused")?.reason).toBe("stale");
    h.say(bob, { type: "answers", base: 4, items: [{ id: "d", intent: {} }, { id: "d", intent: {} }] });
    expect(h.last(bob, "refused")?.reason).toBe("bad_message");
  });
});

describe("resume", () => {
  function longGame(count: number) {
    const game = startedGame();
    for (let at = 0; at < count; at += 1) {
      if (at % 15 === 0) game.h.advance(1000);
      game.h.say(at % 2 === 0 ? game.alice : game.bob, { type: "intent", base: at, id: `i${at}`, intent: { at } });
    }
    return game;
  }

  it("sends what a client lacks in pages of 500 entries and then the new entries as they come", () => {
    const { h, alice } = longGame(1203);
    const bob = h.client("bob");
    h.reconnect(bob);
    h.say(bob, { type: "resume", last: 100, digest: null });
    const pages = h.got(bob, "entries");
    expect(pages.map((page) => [page.from, page.entries.length, page.last])).toEqual([[101, PAGE_ENTRIES, false], [601, PAGE_ENTRIES, false], [1101, 103, true]]);
    expect(h.got(bob, "entry")).toHaveLength(0);
    h.say(alice, { type: "intent", base: 1203, id: "late", intent: {} });
    expect(h.got(bob, "entry").map((message) => message.entry.n)).toEqual([1204]);
  });

  it("does not send a new entry to a socket that has not resumed, and sends an empty last page when nothing is missing", () => {
    const { h, alice } = longGame(4);
    const bob = h.client("bob");
    h.reconnect(bob);
    h.say(alice, { type: "intent", base: 4, id: "x", intent: {} });
    expect(h.got(bob, "entry")).toHaveLength(0);
    h.say(bob, { type: "resume", last: 5, digest: null });
    expect(h.last(bob, "entries")).toEqual({ type: "entries", from: 6, entries: [], last: true });
  });

  it("tells a client that holds what the room does not to go back, and one whose digest is wrong to go back to the start", () => {
    const { h, alice, bob } = longGame(6);
    h.say(alice, { type: "digest", items: [{ n: 3, online: "00000000000000aa", table: 9 }] });
    h.say(bob, { type: "digest", items: [{ n: 3, online: "00000000000000aa", table: 9 }] });
    h.say(bob, { type: "resume", last: 9, digest: 1 });
    expect(h.last(bob, "rewind")).toEqual({ type: "rewind", to: 6 });
    h.say(bob, { type: "resume", last: 3, digest: 10 });
    expect(h.last(bob, "rewind")).toEqual({ type: "rewind", to: 0 });
    h.say(bob, { type: "resume", last: 3, digest: 9 });
    expect(h.last(bob, "entries")?.from).toBe(4);
  });
});

describe("undo", () => {
  it("takes back the sender's own last intent and nothing else", () => {
    const { h, alice, bob } = startedGame();
    h.say(alice, { type: "intent", base: 0, id: "a1", intent: {} });
    h.say(alice, { type: "intent", base: 1, id: "a2", intent: {} });
    h.say(alice, { type: "undo", base: 2, id: "u1", takes: 1, quiet: true });
    expect(h.last(alice, "refused")).toEqual({ type: "refused", reason: "not_allowed", id: "u1" });
    h.say(bob, { type: "undo", base: 2, id: "u2", takes: 2, quiet: true });
    expect(h.last(bob, "refused")?.reason).toBe("not_allowed");
    h.say(alice, { type: "undo", base: 2, id: "u3", takes: 2, quiet: true });
    expect(h.room.log.at(-1)).toEqual({ kind: "undo", n: 3, seat: 0, id: "u3", takes: 2 });
    h.say(alice, { type: "undo", base: 3, id: "u4", takes: 2, quiet: true });
    expect(h.last(alice, "refused")?.reason).toBe("not_allowed");
    h.say(alice, { type: "undo", base: 3, id: "u5", takes: 1, quiet: true });
    expect(h.room.log.at(-1)?.kind).toBe("undo");
    h.say(alice, { type: "undo", base: 4, id: "u6", takes: 99, quiet: true });
    expect(h.last(alice, "refused")?.reason).toBe("unknown_entry");
  });

  it("refuses an undo once the other seat has moved", () => {
    const { h, alice, bob } = startedGame();
    h.say(alice, { type: "intent", base: 0, id: "a1", intent: {} });
    h.say(bob, { type: "intent", base: 1, id: "b1", intent: {} });
    h.say(alice, { type: "undo", base: 2, id: "u1", takes: 1, quiet: true });
    expect(h.last(alice, "refused")?.reason).toBe("not_allowed");
    h.say(bob, { type: "undo", base: 2, id: "u2", takes: 2, quiet: true });
    expect(h.room.log.at(-1)).toMatchObject({ kind: "undo", takes: 2 });
  });
});

describe("proposals and options", () => {
  it("makes a Resign a proposal, and the other seat's OK ends the game", () => {
    const { h, alice, bob } = startedGame();
    h.say(alice, { type: "resign", base: 0, id: "p1" });
    expect(h.last(bob, "room")?.room.proposal).toEqual({ n: 1, seat: 0, what: { kind: "resign" } });
    h.say(bob, { type: "resign", base: 1, id: "p2" });
    expect(h.last(bob, "refused")?.reason).toBe("proposal_open");
    h.say(alice, { type: "reply", base: 1, id: "r0", proposal: 1, ok: true });
    expect(h.last(alice, "refused")?.reason).toBe("no_proposal");
    h.say(bob, { type: "reply", base: 1, id: "r1", proposal: 1, ok: true });
    expect(h.room.head?.phase).toBe("over");
    expect(h.rows.at(-1)?.state).toBe("closed");
    h.say(alice, { type: "intent", base: 2, id: "late", intent: {} });
    expect(h.last(alice, "refused")?.reason).toBe("over");
  });

  it("lets the seat that asked take its request back, and refuses its own Agree", () => {
    const { h, alice, bob } = startedGame();
    h.say(alice, { type: "resign", base: 0, id: "p1" });
    h.say(alice, { type: "reply", base: 1, id: "w0", proposal: 1, ok: true });
    expect(h.last(alice, "refused")?.reason).toBe("no_proposal");
    h.say(alice, { type: "reply", base: 1, id: "w1", proposal: 1, ok: false });
    expect(h.room.head?.proposal).toBeNull();
    expect(h.room.head?.phase).toBe("playing");
    expect(h.last(bob, "room")?.room.proposal).toBeNull();
    h.say(bob, { type: "resign", base: 2, id: "p2" });
    expect(h.last(bob, "room")?.room.proposal).toMatchObject({ seat: 1, what: { kind: "resign" } });
  });

  it("applies an option that shows more only after the other seat's OK, and an answer of no changes nothing", () => {
    const { h, alice, bob } = startedGame();
    h.say(alice, { type: "option", base: 0, id: "o1", option: "openHands", value: true });
    expect(h.room.head?.options.openHands).toBe(false);
    h.say(bob, { type: "reply", base: 1, id: "r1", proposal: 1, ok: false });
    expect(h.room.head?.options.openHands).toBe(false);
    expect(h.room.head?.proposal).toBeNull();
    h.say(bob, { type: "option", base: 2, id: "o2", option: "openHands", value: true });
    h.say(alice, { type: "reply", base: 3, id: "r2", proposal: 3, ok: true });
    expect(h.room.head?.options.openHands).toBe(true);
    expect(h.last(bob, "room")?.room.options.openHands).toBe(true);
  });

  it("applies Open hands turned off at once", () => {
    const { h, alice } = startedGame({ spec: { ...SPEC, options: { openHands: true, spectators: true } } });
    const watcher = h.client("watcher");
    h.connect(watcher);
    h.say(alice, { type: "option", base: 0, id: "o1", option: "openHands", value: false });
    expect(h.room.head?.options.openHands).toBe(false);
    expect(h.room.log[0]).toEqual({ kind: "option", n: 1, seat: 0, id: "o1", option: "openHands", value: false });
    h.say(alice, { type: "option", base: 1, id: "o2", option: "openHands", value: false });
    expect(h.last(alice, "refused")?.reason).toBe("no_change");
    expect(watcher.closed).toBeNull();
  });
});

describe("lifetime", () => {
  it("deletes a room 30 days after its last move, with its row and its stored data", () => {
    const { h, alice, bob } = startedGame();
    h.say(alice, { type: "intent", base: 0, id: "a1", intent: {} });
    const moved = h.now;
    expect(h.alarm).toBe(T0 + DEAL_COUNT_MS + ROOM_LIFETIME_MS);
    h.advance(ROOM_LIFETIME_MS - 1000);
    h.feed({ type: "alarm" });
    expect(h.room.head).not.toBeNull();
    h.say(bob, { type: "intent", base: 1, id: "b1", intent: {} });
    expect(h.alarm).toBe(h.now + ROOM_LIFETIME_MS);
    h.advance(ROOM_LIFETIME_MS);
    h.feed({ type: "alarm" });
    expect(h.room.head).toBeNull();
    expect(h.deletedRows).toEqual([CODE]);
    expect(alice.closed).toBe("expired");
    expect(h.storage.entries.size).toBe(0);
    expect(moved).toBeLessThan(h.now);
  });

  it("holds a log of at most 5000 entries", () => {
    const { h, alice } = startedGame();
    for (let at = 0; at < MAX_LOG_ENTRIES; at += 1) {
      if (at % 10 === 0) h.advance(1000);
      h.say(alice, { type: "intent", base: at, id: `i${at}`, intent: 0 });
    }
    expect(h.room.log).toHaveLength(MAX_LOG_ENTRIES);
    h.advance(1000);
    h.say(alice, { type: "intent", base: MAX_LOG_ENTRIES, id: "over", intent: 0 });
    expect(h.last(alice, "refused")?.reason).toBe("log_full");
  });
});
