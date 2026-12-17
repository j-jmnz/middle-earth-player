// Spectators in the room (docs/architecture.md, Room server, The pure room; docs/plans/online-multiplayer.md, 13): a watch ticket never takes a seat, the seats read the spectators by name and nobody else does, every message
// that acts is refused from a spectator, a seat removes a spectator for good, and a change of the Spectators option needs the other seat's OK both ways.
import { describe, expect, it } from "vitest";

import { MAX_UNWATCHED, type ClientMessage } from "../src/campaign/online/protocol/index.ts";
import { CODE, DECK_A, Harness, SPEC, startedGame, type Client } from "./test-kit.ts";

const WATCHED = { ...SPEC, options: { openHands: false, spectators: true } };

function watching(name = "watcher", options: Parameters<typeof startedGame>[0] = { spec: WATCHED }): { h: Harness; alice: Client; bob: Client; watcher: Client } {
  const game = startedGame(options);
  const watcher = game.h.client(name);
  game.h.connect(watcher, { watch: true });
  return { ...game, watcher };
}

describe("a watch ticket", () => {
  it("takes no seat, even at a table that has a free one, and shows the seats the spectator's name", () => {
    // A room with one seat: the guest seat stays free for a player who joins.
    const lone = new Harness();
    const alice = lone.client("alice");
    lone.connect(alice, { open: WATCHED });
    const watcher = lone.client("watcher");
    lone.connect(watcher, { watch: true });
    expect(lone.last(watcher, "joined")?.you.role).toBe("spectator");
    expect(lone.room.head?.seats).toHaveLength(1);
    expect(lone.last(alice, "room")?.room.watchers).toEqual([{ publicId: watcher.publicId, displayName: "watcher" }]);
    const bob = lone.client("bob");
    lone.connect(bob);
    expect(lone.last(bob, "joined")?.you).toMatchObject({ role: "seat", seat: 1 });
  });

  it("gets the log and the room view and follows the log once it resumed, and reads no name of another spectator", () => {
    const { h, alice, bob, watcher } = watching();
    const other = h.client("other");
    h.connect(other, { watch: true });
    h.say(alice, { type: "intent", base: 0, id: "a1", intent: { type: "Pass" } });
    h.say(watcher, { type: "resume", last: 0, digest: null });
    expect(h.last(watcher, "entries")?.entries).toHaveLength(1);
    h.say(bob, { type: "intent", base: 1, id: "b1", intent: { type: "Pass" } });
    expect(h.last(watcher, "entry")?.entry.n).toBe(2);
    expect(h.last(watcher, "joined")?.deal?.decks[0]).toEqual(DECK_A);
    for (const client of [watcher, other]) {
      for (const message of [...h.got(client, "room"), ...h.got(client, "joined")]) expect(message.room.watchers).toBeUndefined();
    }
    expect(h.last(watcher, "room")?.room.spectators).toBe(2);
    expect(h.last(alice, "room")?.room.watchers?.map((one) => one.displayName)).toEqual(["watcher", "other"]);
    expect(h.last(bob, "room")?.room.watchers).toHaveLength(2);
  });

  it("is refused when the option is off", () => {
    const { h } = watching("watcher", { spec: { ...SPEC, options: { openHands: false, spectators: false } } });
    expect(h.client("watcher").closed).toBe("full");
  });

  it("updates the seats' list when a spectator leaves", () => {
    const { h, alice, watcher } = watching();
    h.feed({ type: "closed", socket: watcher.socket });
    expect(h.last(alice, "room")?.room.watchers).toEqual([]);
    expect(h.last(alice, "room")?.room.spectators).toBe(0);
  });
});

// Each message that acts, as a spectator could send it. The room refuses every one with `spectator` and changes nothing.
const ACTS: readonly ClientMessage[] = [
  { type: "deck", deck: {} },
  { type: "ready", ready: true },
  { type: "deal" },
  { type: "leave" },
  { type: "remove" },
  { type: "closeTable" },
  { type: "giveSeat" },
  { type: "takeSeat" },
  { type: "endTable" },
  { type: "continueAlone" },
  { type: "again", code: CODE },
  { type: "intent", base: 0, id: "x1", intent: { type: "Pass" } },
  { type: "answers", base: 0, items: [{ id: "x2", intent: { type: "Pass" } }] },
  { type: "digest", items: [{ n: 1, online: "00000000000000aa", table: 7 }] },
  { type: "undo", base: 0, id: "x3", takes: 1, quiet: true },
  { type: "option", base: 0, id: "x4", option: "openHands", value: true },
  { type: "option", base: 0, id: "x5", option: "spectators", value: false },
  { type: "resign", base: 0, id: "x6" },
  { type: "reply", base: 0, id: "x7", proposal: 1, ok: true },
  { type: "signal", n: 0, data: { k: "v", l: null, p: null, o: null, d: null } },
  { type: "repairDigest", item: { n: 1, online: "00000000000000aa", table: 7 } },
  { type: "stateCopy", n: 0, state: {} },
  { type: "stateCheck", n: 0, ok: true },
  { type: "stampReport", stamp: { engine: 27, world: null }, clean: true },
  { type: "removeSpectator", publicId: "alice".padEnd(22, "_") },
];

describe("what a spectator may send", () => {
  it.each(ACTS.map((message) => [message.type + ("option" in message ? `:${message.option}` : ""), message] as const))("refuses %s", (_name, message) => {
    const { h, watcher } = watching();
    h.say(watcher, { type: "resume", last: 0, digest: null });
    const before = { head: h.room.head, log: h.room.log, decks: h.room.decks };
    h.say(watcher, message);
    expect(h.refusals(watcher).at(-1)).toBe("spectator");
    expect(h.room.head).toBe(before.head);
    expect(h.room.log).toBe(before.log);
    expect(h.room.decks).toBe(before.decks);
    expect(watcher.closed).toBeNull();
  });

  it("refuses a fault report", () => {
    const { h, watcher } = watching();
    h.say(watcher, { type: "report", report: { version: 1, scenarioId: null, difficulty: null, seed: 1, decks: [{}, {}], startN: 0, entries: [], digests: [], faults: [{ kind: "unread", n: null }], stamp: { engine: 27, world: null }, roomStamp: null } });
    expect(h.refusals(watcher).at(-1)).toBe("spectator");
  });
});

describe("removing a spectator", () => {
  it("closes the spectator with a reason of its own, tells the seats, and does not let the account back", () => {
    const { h, alice, bob, watcher } = watching();
    h.say(alice, { type: "removeSpectator", publicId: watcher.publicId });
    expect(watcher.closed).toBe("unwatched");
    expect(h.last(bob, "room")?.room.watchers).toEqual([]);
    expect(h.room.head?.unwatched).toEqual([watcher.publicId]);
    h.connect(watcher, { watch: true });
    expect(watcher.closed).toBe("unwatched");
    h.connect(watcher);
    expect(watcher.closed).toBe("unwatched");
    // The seats are not affected, and another spectator still comes.
    const other = h.client("other");
    h.connect(other, { watch: true });
    expect(h.last(other, "joined")?.you.role).toBe("spectator");
  });

  it("does not let a removed spectator take the free seat of a waiting room with a join ticket", () => {
    const h = new Harness();
    const alice = h.client("alice");
    const watcher = h.client("watcher");
    h.connect(alice, { open: { ...SPEC, options: { openHands: false, spectators: true } } });
    h.connect(watcher, { watch: true });
    h.say(alice, { type: "removeSpectator", publicId: watcher.publicId });
    h.connect(watcher);
    expect(watcher.closed).toBe("unwatched");
    expect(h.room.head?.seats).toHaveLength(1);
  });

  it("is refused for an account that does not watch, and either seat may remove", () => {
    const { h, alice, bob, watcher } = watching();
    h.say(alice, { type: "removeSpectator", publicId: bob.publicId });
    expect(h.refusals(alice).at(-1)).toBe("no_change");
    h.say(bob, { type: "removeSpectator", publicId: watcher.publicId });
    expect(watcher.closed).toBe("unwatched");
  });

  it("remembers at most MAX_UNWATCHED removed spectators, the newest", () => {
    const { h, alice } = watching();
    for (let at = 0; at < MAX_UNWATCHED + 3; at += 1) {
      const one = h.client(`gone${at}`);
      h.connect(one, { watch: true });
      h.say(alice, { type: "removeSpectator", publicId: one.publicId });
      h.advance(1000);
    }
    expect(h.room.head?.unwatched).toHaveLength(MAX_UNWATCHED);
    expect(h.room.head?.unwatched?.at(-1)).toBe(h.client(`gone${MAX_UNWATCHED + 2}`).publicId);
  });
});

describe("the Spectators option in play", () => {
  it("needs the other seat's OK to turn off, and the spectators leave with the reason", () => {
    const { h, alice, bob, watcher } = watching();
    h.say(alice, { type: "option", base: 0, id: "o1", option: "spectators", value: false });
    expect(h.room.head?.options.spectators).toBe(true);
    expect(watcher.closed).toBeNull();
    expect(h.last(bob, "room")?.room.proposal).toMatchObject({ seat: 0, what: { kind: "option", option: "spectators", value: false } });
    h.say(bob, { type: "reply", base: 1, id: "r1", proposal: 1, ok: true });
    expect(h.room.head?.options.spectators).toBe(false);
    expect(watcher.closed).toBe("spectators_off");
    expect(h.last(alice, "room")?.room.watchers).toEqual([]);
  });

  it("needs the other seat's OK to turn on, and an answer of no changes nothing", () => {
    const { h, alice, bob } = startedGame();
    h.say(bob, { type: "option", base: 0, id: "o1", option: "spectators", value: true });
    h.say(alice, { type: "reply", base: 1, id: "r1", proposal: 1, ok: false });
    expect(h.room.head?.options.spectators).toBe(false);
    const late = h.client("late");
    h.connect(late, { watch: true });
    expect(late.closed).toBe("full");
    h.say(bob, { type: "option", base: 2, id: "o2", option: "spectators", value: true });
    h.say(alice, { type: "reply", base: 3, id: "r2", proposal: 3, ok: true });
    expect(h.room.head?.options.spectators).toBe(true);
    const next = h.client("next");
    h.connect(next, { watch: true });
    expect(h.last(next, "joined")?.you.role).toBe("spectator");
    expect(h.rows.at(-1)?.options.spectators).toBe(true);
  });
});
