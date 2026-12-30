// A seat of a game in play, in the session (docs/architecture.md, Online session, Seats in play; docs/plans/online-multiplayer.md, section 15): give it, be given one and go on with both seats, take a seat after a week of
// absence, end the game, and go on alone from a stopped table. Two sessions on the real pure room, in memory.
import { beforeAll, describe, expect, it } from "vitest";

import { ABSENT_SEAT_MS } from "../protocol/index.ts";
import { differing, onlineKit, type Kit } from "../../../../test/harness/online/kit.ts";

import { canCloseDealt, closedUnplayed } from "./lobby.ts";
import { canHandOver, seatOffer } from "./seats.ts";
import { onlineStep } from "./step.ts";
import { statusOf } from "./view.ts";

let kit: Kit;
beforeAll(async () => {
  kit = await onlineKit();
}, 60_000);

const keep = { type: "Keep" } as const;
const DAY = 86_400_000;

describe("giving a seat", () => {
  it("ends the giver's place with `gave` and tells the other session that the seat was given, with the giver's name", () => {
    const net = kit.net();
    const [a, b] = net.peers;
    net.act(a, { type: "intent", intent: keep });
    net.act(a, { type: "giveSeat" });
    expect(a.session.ended).toBe("gave");
    expect(statusOf(a.session)).toEqual({ kind: "ended", reason: "gave" });
    expect(statusOf(b.session)).toEqual({ kind: "given", by: "alice" });
    expect(seatOffer(b.session.room, b.session.seat, net.now)).toEqual({ kind: "given" });
    expect(seatOffer(a.session.room, a.session.seat, net.now)).toBeNull();
    expect(canHandOver(b.session)).toBe(true);
  });

  it("takes no move while the seat waits for the other player: the room refuses it in words", () => {
    const net = kit.net();
    const [a, b] = net.peers;
    net.act(a, { type: "giveSeat" });
    net.act(b, { type: "intent", intent: keep });
    expect(net.h.room.log).toHaveLength(0);
    expect(b.session.pending).toBeNull();
  });

  it("sends nothing from a session that has no seat or no joined socket", () => {
    const net = kit.net();
    const [a] = net.peers;
    net.cut(a);
    const before = a.sent.length;
    net.act(a, { type: "giveSeat" });
    expect(a.sent).toHaveLength(before);
  });
});

describe("going on with both seats", () => {
  it("closes the room for the taker with `taken` and holds the game whole: the log it replayed, as a local game's record", () => {
    const net = kit.net();
    const [a, b] = net.peers;
    net.act(a, { type: "intent", intent: keep });
    net.act(b, { type: "intent", intent: keep });
    net.act(a, { type: "giveSeat" });
    net.act(b, { type: "takeSeat" });
    expect(b.session.ended).toBe("taken");
    expect(net.h.room.head).toBeNull();
    // The record a standalone game starts from: the intents that stand, both seats', and a check for each.
    expect(b.session.active?.intents.map((intent) => intent.type)).toEqual(["Keep", "Keep"]);
    expect(b.session.active?.checks).toHaveLength(2);
    expect(canHandOver(b.session)).toBe(true);
  });

  it("ends the game for the player who was given the seat and chose End the game here", () => {
    const net = kit.net();
    const [a, b] = net.peers;
    net.act(a, { type: "giveSeat" });
    net.act(b, { type: "endTable" });
    expect(b.session.ended).toBe("ended");
    expect(net.h.room.head).toBeNull();
  });
});

describe("a seat whose player is away", () => {
  it("is offered to the other player after a week with no connection, and the room agrees", () => {
    const net = kit.net();
    const [a, b] = net.peers;
    net.cut(a);
    // The other player stays away: its link does not connect again.
    a.reconnectAt = null;
    net.settle();
    expect(b.session.room?.seats[0]?.connected).toBe(false);
    const away = net.now;
    // The room's picture holds the time of the absence once this session joins again.
    net.cut(b);
    net.advance(6000);
    const room = b.session.room;
    expect(room?.seats[0]).toMatchObject({ connected: false, awaySince: away });
    expect(seatOffer(room, b.session.seat, away + ABSENT_SEAT_MS - 1)).toBeNull();
    expect(seatOffer(room, b.session.seat, away + ABSENT_SEAT_MS + 3 * DAY)).toEqual({ kind: "absent", days: 10 });
    // The room refuses before the week and closes with `taken` after it.
    net.act(b, { type: "takeSeat" });
    expect(b.session.ended).toBeNull();
    // The player is told why nothing happened.
    expect(b.notices.at(-1)).toMatch(/not free/);
    net.t += ABSENT_SEAT_MS;
    net.act(b, { type: "takeSeat" });
    expect(b.session.ended).toBe("taken");
  });

  it("offers nothing while the game is not in play, is stopped, or the other player is here", () => {
    const here = { seat: 0 as const, publicId: "A".repeat(22), displayName: "Frodo", ready: true, hasDeck: true, face: null, connected: true };
    const view = { code: "C".repeat(22), phase: "playing" as const, scenarioId: "s", difficulty: null, isPublic: false, options: { openHands: false, spectators: false }, seats: [here, { ...here, seat: 1 as const, publicId: "B".repeat(22) }], spectators: 0, stamp: { engine: 1, world: null }, last: 0, stopped: null, repair: null, proposal: null };
    const gone = { ...view, seats: [{ ...here, connected: false, awaySince: 0 }, view.seats[1]] };
    expect(seatOffer(view, 1, 10 * DAY)).toBeNull();
    expect(seatOffer(gone, 1, 10 * DAY)).toEqual({ kind: "absent", days: 10 });
    expect(seatOffer(gone, null, 10 * DAY)).toBeNull();
    expect(seatOffer({ ...gone, stopped: "difference" }, 1, 10 * DAY)).toBeNull();
    expect(seatOffer({ ...gone, phase: "over" }, 1, 10 * DAY)).toBeNull();
    expect(seatOffer({ ...gone, given: 0 }, 1, 0)).toEqual({ kind: "given" });
    expect(seatOffer({ ...gone, given: 1 }, 1, 10 * DAY)).toBeNull();
  });
});

describe("a stopped table", () => {
  it("lets each seat go on alone when its device holds the game; the room closes when both did", () => {
    const net = kit.net({ patches: [{}, { reduce: differing((_state, intent) => intent.type === "Keep") }] });
    const [a, b] = net.peers;
    net.act(a, { type: "intent", intent: keep });
    net.act(b, { type: "intent", intent: keep });
    expect(statusOf(a.session)).toEqual({ kind: "stopped", reason: "difference" });
    expect(canHandOver(a.session)).toBe(true);
    net.act(a, { type: "continueAlone" });
    expect(net.h.room.head?.alone).toEqual([0]);
    net.act(b, { type: "continueAlone" });
    expect(net.h.room.head).toBeNull();
  });

  it("can be gone on from after a state copy failed its check: the guest's device holds the game as it stood before the copy", () => {
    const net = kit.net({ patches: [{}, { reduce: differing((state, intent) => intent.type === "Keep" && state.activeSeat === 0), expected: { scenarioId: "another-scenario", seatCount: 2 } }] });
    const [a, b] = net.peers;
    net.act(a, { type: "intent", intent: keep });
    expect(statusOf(b.session)).toEqual({ kind: "stopped", reason: "check" });
    expect(canHandOver(b.session)).toBe(true);
    expect(b.session.active?.intents).toHaveLength(1);
  });
});

describe("closing a dealt table with no move", () => {
  const broken = { open: () => { throw new Error("A deck of this table is not one this app can deal."); } };

  it("lets the host close a table whose deal opened on neither device, and ends the other player's place", () => {
    const net = kit.net({ patches: [broken, broken] });
    const [a, b] = net.peers;
    expect(statusOf(a.session)).toEqual({ kind: "stopped", reason: "check" });
    expect([a.session, b.session].map(canCloseDealt)).toEqual([true, false]);
    net.act(a, { type: "closeTable" });
    expect([a.session.ended, b.session.ended]).toEqual(["closed", "closed"]);
    expect(net.h.room.head).toBeNull();
    expect(closedUnplayed(b.session)).toBe(true);
  });

  it("is not offered while the host's own first move is on its way, since the room would refuse it", () => {
    const [a] = kit.net().peers;
    const sent = onlineStep(a.session, { type: "intent", intent: keep }, 0).session;
    expect([sent.pending !== null, sent.room?.last, canCloseDealt(sent)]).toEqual([true, 0, false]);
  });

  it("sends nothing once a move was made: the game is the two players' to end", () => {
    const net = kit.net();
    const [a] = net.peers;
    expect(canCloseDealt(a.session)).toBe(true);
    net.act(a, { type: "intent", intent: keep });
    expect(canCloseDealt(a.session)).toBe(false);
    const before = a.sent.length;
    net.act(a, { type: "closeTable" });
    expect(a.sent).toHaveLength(before);
    expect(net.h.room.head?.phase).toBe("playing");
  });
});
