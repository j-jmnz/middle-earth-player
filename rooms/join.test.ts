// Opening a room, joining it, the protocol version, takeover, spectators, the account server's answers in any order, presence and the waiting room's close (docs/architecture.md, Room server).
import { MAX_PENDING_SOCKETS, MAX_SPECTATORS, PENDING_SOCKET_MS, PROTOCOL_VERSION, WAITING_ROOM_MS } from "../src/campaign/online/protocol/index.ts";
import { describe, expect, it } from "vitest";

import { CODE, Harness, SPEC, T0 } from "./test-kit.ts";

function opened(spec = SPEC) {
  const h = new Harness();
  const alice = h.client("alice");
  h.connect(alice, { open: spec });
  return { h, alice };
}

describe("opening a room", () => {
  it("writes the row, counts it and tells the host only when the account server accepted the row", () => {
    const h = new Harness();
    h.hold = false;
    h.rowOutcome = { ok: true };
    const alice = h.client("alice");
    h.connect(alice, { open: SPEC });
    expect(h.rows[0]).toEqual({ code: CODE, state: "open", seats: [alice.publicId], isPublic: false, scenarioId: SPEC.scenarioId, difficulty: "Normal", hostConnected: true, heroes: [], threat: null, options: { openHands: false, spectators: false }, engine: SPEC.engineVersion, announce: false });
    expect(h.counts).toEqual(["opened"]);
    expect(h.last(alice, "joined")).toMatchObject({ you: { role: "seat", seat: 0 }, deal: null, room: { phase: "lobby", code: CODE, stamp: { engine: 27, world: null } } });
    expect(h.room.head?.seed).toBe(12345);
  });

  it("refuses the host and forgets the room when the account server has five open rooms of the host already", () => {
    const h = new Harness();
    h.rowOutcome = { ok: false, reason: "too_many_rooms" };
    const alice = h.client("alice");
    h.connect(alice, { open: SPEC });
    expect(h.refusals(alice)).toEqual(["room_limit"]);
    expect(alice.closed).toBe("room_limit");
    expect(h.room.head).toBeNull();
    expect(h.counts).toEqual([]);
  });

  it("deletes a row that was written for a host that left before the answer", () => {
    const h = new Harness();
    const alice = h.client("alice");
    h.rowOutcome = { ok: true };
    h.connect(alice, { open: SPEC });
    h.feed({ type: "closed", socket: alice.socket });
    h.feed({ type: "rowAnswer", code: CODE, outcome: { ok: true } });
    expect(h.deletedRows).toEqual([CODE]);
  });

  it("refuses an open ticket on a room that exists and a join hello that carries an open request", () => {
    const { h } = opened();
    const carol = h.client("carol");
    h.connect(carol, { open: SPEC });
    expect(carol.closed).toBe("ticket");
    const dave = h.client("dave");
    const socket = h.connect(dave, { ticket: h.ticketFor(dave, "join"), open: SPEC });
    expect(socket).toBeTruthy();
    expect(dave.closed).toBe("bad_message");
  });
});

describe("joining", () => {
  it("seats a second player as the guest and tells the host", () => {
    const { h, alice } = opened();
    const bob = h.client("bob");
    h.connect(bob);
    expect(h.last(bob, "joined")?.you).toEqual({ role: "seat", seat: 1, publicId: bob.publicId, chat: { accepted: false, ban: null } });
    expect(h.last(alice, "room")?.room.seats.map((seat) => seat.displayName)).toEqual(["alice", "bob"]);
    expect(h.rows.at(-1)?.state).toBe("full");
    expect(h.rows.at(-1)?.seats).toEqual([alice.publicId, bob.publicId]);
  });

  it("answers an unknown ticket and a ticket for another room by closing, and counts a wrong code for the account", () => {
    const { h } = opened();
    const eve = h.client("eve");
    h.connect(eve, { ticket: "no-such-ticket" });
    expect(eve.closed).toBe("ticket");
    const frank = h.client("frank");
    h.connect(frank, { ticket: h.ticketFor(frank, "join", "BBBBBBBBBBBBBBBBBBBBBB") });
    expect(frank.closed).toBe("ticket");
    // A room that does not exist: the object is empty.
    const empty = new Harness();
    const gina = empty.client("gina");
    empty.connect(gina);
    expect(gina.closed).toBe("no_room");
    expect(empty.wrongCodes).toEqual([gina.publicId]);
  });

  it("refuses a first message of another protocol and says which side must update", () => {
    for (const [protocol, update] of [[PROTOCOL_VERSION + 1, "room"], [PROTOCOL_VERSION - 1, "app"]] as const) {
      const h = new Harness();
      const alice = h.client("alice");
      h.connect(alice, { open: SPEC, protocol });
      expect(h.last(alice, "refused")).toEqual({ type: "refused", reason: "protocol", update });
      expect(alice.closed).toBe("protocol");
      expect(h.effects.some((effect) => effect.type === "redeem")).toBe(false);
    }
  });

  it("closes a socket whose first message is not a hello or is not JSON", () => {
    const { h } = opened();
    const bob = h.client("bob");
    h.feed({ type: "connect", socket: "x1", ticket: "t", code: CODE, seed: null });
    bob.socket = "x1";
    h.sayText(bob, "{not json");
    expect(bob.closed).toBe("bad_message");
    const carol = h.client("carol");
    h.feed({ type: "connect", socket: "x2", ticket: "t", code: CODE, seed: null });
    carol.socket = "x2";
    h.sayText(carol, JSON.stringify({ type: "ready", ready: true }));
    expect(carol.closed).toBe("bad_message");
  });
});

describe("a third connection", () => {
  it("is refused when the table has no Spectators option", () => {
    const { h } = opened();
    h.connect(h.client("bob"));
    const carol = h.client("carol");
    h.connect(carol);
    expect(carol.closed).toBe("full");
    expect(h.room.head?.seats).toHaveLength(2);
  });

  it("watches when the option is on, up to eight, and is told apart from a seat", () => {
    const { h, alice } = opened({ ...SPEC, options: { openHands: false, spectators: true } });
    const bob = h.client("bob");
    h.connect(bob);
    for (let at = 0; at < MAX_SPECTATORS; at += 1) {
      const watcher = h.client(`watch${at}`);
      h.connect(watcher);
      expect(h.last(watcher, "joined")?.you.role).toBe("spectator");
    }
    const late = h.client("late");
    h.connect(late);
    expect(late.closed).toBe("full");
    expect(h.last(alice, "room")?.room.spectators).toBe(MAX_SPECTATORS);
    expect(h.room.head?.seats).toHaveLength(2);
  });

  it("is a second connection of one account: it takes over the first, which is closed with the reason", () => {
    const { h, alice } = opened();
    const bob = h.client("bob");
    h.connect(bob);
    const first = bob.socket;
    h.connect(bob);
    expect(bob.socket).not.toBe(first);
    expect(h.effects.filter((effect) => effect.type === "close" && effect.socket === first)).toEqual([{ type: "close", socket: first, reason: "taken_over" }]);
    expect(h.last(bob, "joined")?.you).toMatchObject({ role: "seat", seat: 1 });
    expect(Object.keys(h.room.connections)).toHaveLength(2);
    expect(h.last(alice, "presence")?.seats).toEqual([{ seat: 0, connected: true }, { seat: 1, connected: true }]);
  });

  it("never lets one account hold a seat and a place among the spectators", () => {
    const { h } = opened({ ...SPEC, options: { openHands: false, spectators: true } });
    const bob = h.client("bob");
    h.connect(bob);
    h.connect(bob);
    h.connect(bob);
    const holders = Object.values(h.room.connections).filter((connection) => connection.stage === "live" && connection.publicId === bob.publicId);
    expect(holders).toHaveLength(1);
  });
});

describe("the account server's answers", () => {
  it("gives the seat by the seat list as it is when the answer arrives, in either order", () => {
    for (const order of [[0, 1], [1, 0]]) {
      const { h } = opened();
      const bob = h.client("bob");
      const carol = h.client("carol");
      h.hold = true;
      h.connect(bob);
      h.connect(carol);
      expect(h.held).toHaveLength(2);
      h.release(...order);
      const [firstName] = order[0] === 0 ? ["bob"] : ["carol"];
      const winner = firstName === "bob" ? bob : carol;
      const loser = firstName === "bob" ? carol : bob;
      expect(h.last(winner, "joined")?.you).toMatchObject({ role: "seat", seat: 1 });
      expect(loser.closed).toBe("full");
      expect(h.room.head?.seats.map((seat) => seat.publicId)).toEqual([h.client("alice").publicId, winner.publicId]);
    }
  });

  it("lets two connections of one account answer in either order and keeps one", () => {
    for (const order of [[0, 1], [1, 0]]) {
      const { h } = opened();
      const bob = h.client("bob");
      h.hold = true;
      h.connect(bob);
      const first = bob.socket;
      h.connect(bob);
      const second = bob.socket;
      h.release(...order);
      const live = Object.entries(h.room.connections).filter(([, connection]) => connection.stage === "live" && connection.publicId === bob.publicId);
      expect(live).toHaveLength(1);
      expect([first, second]).toContain(live[0]?.[0]);
      expect(h.room.head?.seats).toHaveLength(2);
    }
  });

  it("forgets an answer for a socket that closed while the account server thought", () => {
    const { h } = opened();
    const bob = h.client("bob");
    h.hold = true;
    h.connect(bob);
    h.feed({ type: "closed", socket: bob.socket });
    h.release(0);
    expect(h.room.head?.seats).toHaveLength(1);
    expect(h.inbox(bob)).toEqual([]);
  });
});

describe("presence and the waiting room", () => {
  it("shows a closed socket as away, writes the host's absence to the row and closes the room 30 minutes later", () => {
    const { h, alice } = opened();
    const bob = h.client("bob");
    h.connect(bob);
    h.feed({ type: "closed", socket: alice.socket });
    expect(h.last(bob, "presence")?.seats[0]).toEqual({ seat: 0, connected: false });
    expect(h.rows.at(-1)?.hostConnected).toBe(false);
    expect(h.alarm).toBe(T0 + WAITING_ROOM_MS);
    h.advance(WAITING_ROOM_MS - 1);
    h.feed({ type: "alarm" });
    expect(h.room.head).not.toBeNull();
    expect(h.alarm).toBe(T0 + WAITING_ROOM_MS);
    h.advance(1);
    h.feed({ type: "alarm" });
    expect(h.room.head).toBeNull();
    expect(bob.closed).toBe("closed");
    expect(h.deletedRows).toEqual([CODE]);
    expect(h.storage.head).toBeNull();
  });

  it("does not close the room when the host came back, and the host's return clears the clock", () => {
    const { h, alice } = opened();
    h.connect(h.client("bob"));
    h.feed({ type: "closed", socket: alice.socket });
    h.advance(WAITING_ROOM_MS / 2);
    h.connect(alice);
    expect(h.room.head?.hostAwaySince).toBeNull();
    h.advance(WAITING_ROOM_MS);
    h.feed({ type: "alarm" });
    expect(h.room.head).not.toBeNull();
  });
});

describe("sign-out and ban", () => {
  it("closes the account's sockets with the reason and leaves the seat", () => {
    const { h, alice } = opened();
    const bob = h.client("bob");
    h.connect(bob);
    h.feed({ type: "account", publicId: bob.publicId, reason: "banned" });
    expect(bob.closed).toBe("banned");
    h.feed({ type: "account", publicId: alice.publicId, reason: "signed_out" });
    expect(alice.closed).toBe("signed_out");
    expect(h.room.head?.seats).toHaveLength(2);
  });
});

describe("a socket that never finishes", () => {
  it("is closed 30 seconds after it connected, with an alarm for an object that holds nothing else", () => {
    const h = new Harness();
    const eve = h.client("eve");
    h.feed({ type: "connect", socket: "x1", ticket: "t", code: CODE, seed: null });
    eve.socket = "x1";
    expect(h.alarm).toBe(T0 + PENDING_SOCKET_MS);
    h.advance(PENDING_SOCKET_MS);
    h.feed({ type: "alarm" });
    expect(eve.closed).toBe("timeout");
    expect(h.room.connections).toEqual({});
    expect(h.alarm).toBeNull();
  });

  it("holds at most 16 sockets that wait for a ticket and closes the next at once", () => {
    const h = new Harness();
    for (let at = 0; at < MAX_PENDING_SOCKETS; at += 1) h.feed({ type: "connect", socket: `p${at}`, ticket: "t", code: CODE, seed: null });
    expect(Object.keys(h.room.connections)).toHaveLength(MAX_PENDING_SOCKETS);
    const out = h.feed({ type: "connect", socket: "extra", ticket: "t", code: CODE, seed: null });
    expect(out.effects).toContainEqual({ type: "close", socket: "extra", reason: "timeout" });
    expect(h.room.connections["extra"]).toBeUndefined();
    expect(Object.keys(h.room.connections)).toHaveLength(MAX_PENDING_SOCKETS);
  });

  it("does not close a socket that is waiting for the account server's answer once it has its place", () => {
    const { h, alice } = opened();
    h.advance(PENDING_SOCKET_MS * 2);
    h.feed({ type: "alarm" });
    expect(alice.closed).toBeNull();
  });
});
