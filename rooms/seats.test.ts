// A game in play loses a seat (docs/architecture.md, Room server, Room seats in play; docs/plans/online-multiplayer.md, section 15): give, take after a given seat or a week of absence, end the game, and go on alone from a stopped table.
import { describe, expect, it } from "vitest";

import { ABSENT_SEAT_MS, ROOM_LIFETIME_MS } from "../src/campaign/online/protocol/index.ts";
import { digestOf, startedGame } from "./test-kit.ts";

describe("giving a seat", () => {
  it("closes the giver's sockets with `gave`, tells the other seat and takes no entry until it answers", () => {
    const { h, alice, bob } = startedGame();
    h.say(alice, { type: "giveSeat" });
    expect(alice.closed).toBe("gave");
    expect(h.refusals(alice)).toEqual(["gave"]);
    expect(h.last(bob, "room")?.room.given).toBe(0);
    h.say(bob, { type: "intent", base: 0, id: "i1", intent: { type: "Pass" } });
    expect(h.refusals(bob)).toEqual(["given"]);
    expect(h.room.log).toHaveLength(0);
  });

  it("is refused for a spectator and once a seat was given", () => {
    const { h, alice, bob } = startedGame({ spec: { scenarioId: "a-journey-to-rhosgobel", difficulty: "Normal", engineVersion: 27, isPublic: false, announce: false, options: { openHands: false, spectators: true } } });
    const eve = h.client("eve");
    h.connect(eve);
    h.say(eve, { type: "giveSeat" });
    expect(h.refusals(eve)).toEqual(["spectator"]);
    h.say(bob, { type: "giveSeat" });
    expect(bob.closed).toBe("gave");
    h.say(alice, { type: "giveSeat" });
    expect(h.refusals(alice)).toEqual(["given"]);
  });

  it("is refused once the game is over", () => {
    const { h, alice, bob } = startedGame();
    h.say(alice, { type: "resign", base: 0, id: "r1" });
    h.say(bob, { type: "reply", base: 1, id: "r2", proposal: 1, ok: true });
    h.say(alice, { type: "giveSeat" });
    expect(h.refusals(alice)).toEqual(["over"]);
  });

  it("does not let the giver sit down again, and gives the seat to no other account", () => {
    const { h, alice, bob } = startedGame();
    h.say(alice, { type: "giveSeat" });
    h.connect(alice);
    expect(alice.closed).toBe("gave");
    const cleo = h.client("cleo");
    h.connect(cleo);
    expect(cleo.closed).toBe("full");
    expect(h.last(bob, "room")?.room.seats.map((seat) => seat.displayName)).toEqual(["alice", "bob"]);
  });

  it("drops a proposal the giver left open, so the other seat is not asked to answer one nobody can take back", () => {
    const { h, alice, bob } = startedGame();
    h.say(alice, { type: "resign", base: 0, id: "r1" });
    expect(h.last(bob, "room")?.room.proposal).not.toBeNull();
    h.say(alice, { type: "giveSeat" });
    expect(h.last(bob, "room")?.room.proposal).toBeNull();
  });
});

describe("taking the seat", () => {
  it("is allowed to the other player once the seat was given: the room closes with `taken` and its row is deleted", () => {
    const { h, alice, bob } = startedGame();
    h.say(alice, { type: "giveSeat" });
    h.say(bob, { type: "takeSeat" });
    expect(bob.closed).toBe("taken");
    expect(h.room.head).toBeNull();
    expect(h.deletedRows).toEqual(["AAAAAAAAAAAAAAAAAAAAAA"]);
  });

  it("lets the player who was given a seat end the game instead", () => {
    const { h, alice, bob } = startedGame();
    h.say(alice, { type: "giveSeat" });
    h.say(bob, { type: "endTable" });
    expect(bob.closed).toBe("ended");
    expect(h.room.head).toBeNull();
  });

  it("refuses the giver, a seat nobody gave and End game when nothing was given", () => {
    const { h, alice, bob } = startedGame();
    h.say(bob, { type: "takeSeat" });
    expect(h.refusals(bob)).toEqual(["not_absent"]);
    h.say(bob, { type: "endTable" });
    expect(h.refusals(bob)).toEqual(["not_absent", "not_allowed"]);
    expect(alice.closed).toBeNull();
    expect(h.room.head).not.toBeNull();
  });

  it("is refused for a seat whose player is away less than a week, allowed at a week, and never while the player is back", () => {
    const { h, alice, bob } = startedGame();
    h.feed({ type: "closed", socket: alice.socket });
    expect(h.room.head?.seats[0]?.awaySince).toBe(h.now);
    h.advance(ABSENT_SEAT_MS - 1);
    h.say(bob, { type: "takeSeat" });
    expect(h.refusals(bob)).toEqual(["not_absent"]);
    h.advance(1);
    h.connect(alice);
    expect(h.room.head?.seats[0]?.awaySince).toBeNull();
    h.say(bob, { type: "takeSeat" });
    expect(h.refusals(bob)).toEqual(["not_absent", "not_absent"]);
    h.feed({ type: "closed", socket: alice.socket });
    h.advance(ABSENT_SEAT_MS);
    h.say(bob, { type: "takeSeat" });
    expect(bob.closed).toBe("taken");
  });

  it("shows the absence in the room's picture the next time the other seat connects", () => {
    const { h, alice, bob } = startedGame();
    h.feed({ type: "closed", socket: alice.socket });
    const since = h.now;
    h.advance(1000);
    h.connect(bob);
    expect(h.last(bob, "joined")?.room.seats[0]).toMatchObject({ connected: false, awaySince: since });
  });

  it("keeps the room's lifetime: an absent seat does not move the 30 days", () => {
    const { h, alice } = startedGame();
    h.feed({ type: "closed", socket: alice.socket });
    h.advance(ROOM_LIFETIME_MS);
    h.feed({ type: "alarm" });
    expect(h.room.head).toBeNull();
  });
});

describe("going on alone from a stopped table", () => {
  function stopped() {
    const { h, alice, bob } = startedGame();
    h.say(alice, { type: "intent", base: 0, id: "a1", intent: { type: "Pass" } });
    h.say(alice, { type: "digest", world: "w", items: [digestOf(1)] });
    h.say(bob, { type: "digest", world: "x", items: [digestOf(1, "00000000000000bb", 8)] });
    return { h, alice, bob };
  }

  it("is refused while the table is not stopped", () => {
    const { h, alice } = startedGame();
    h.say(alice, { type: "continueAlone" });
    expect(h.refusals(alice)).toEqual(["not_stopped"]);
  });

  it("notes the seat, and closes the room when both seats went on alone", () => {
    const { h, alice, bob } = stopped();
    expect(h.room.head?.stopped).not.toBeNull();
    h.say(alice, { type: "continueAlone" });
    expect(h.room.head?.alone).toEqual([0]);
    h.say(alice, { type: "continueAlone" });
    expect(h.refusals(alice).at(-1)).toBe("no_change");
    h.say(bob, { type: "continueAlone" });
    expect(h.room.head).toBeNull();
    expect(bob.closed).toBe("closed");
  });

  it("refuses Give my seat and Take the seat on a stopped table", () => {
    const { h, alice, bob } = stopped();
    h.say(alice, { type: "giveSeat" });
    h.say(bob, { type: "takeSeat" });
    expect(h.refusals(alice).at(-1)).toBe("stopped");
    expect(h.refusals(bob).at(-1)).toBe("stopped");
  });
});
