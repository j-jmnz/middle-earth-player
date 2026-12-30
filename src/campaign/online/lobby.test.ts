// The waiting room's picture and the check of two faces together (docs/brief.md, Screens).
import { describe, expect, it } from "vitest";

import { crossProblem, parseOnlineDeck } from "./deck.ts";
import { lobbyOf } from "./lobby.ts";
import type { Face, RoomView } from "./protocol/index.ts";

const names: Record<string, string> = { a: "Aragorn", b: "Boromir", c: "Aragorn", u: "Unique Ally" };
const nameOf = (code: string) => names[code] ?? code;
const face = (heroes: string[], shared: string[] = []): Face => ({ heroes, threat: 20, shared });

function room(seats: Partial<RoomView["seats"][number]>[]): RoomView {
  return {
    code: "C".repeat(22), phase: "lobby", scenarioId: "a-shadow-of-the-past", difficulty: "Normal", isPublic: false, options: { openHands: false, spectators: false },
    seats: seats.map((seat, at) => ({ seat: at as 0 | 1, publicId: "A".repeat(21) + at, displayName: at === 0 ? "Frodo" : "Sam", ready: false, hasDeck: false, face: null, connected: true, ...seat })),
    spectators: 0, stamp: { engine: 1, world: null }, last: 0, stopped: null, repair: null, proposal: null,
  };
}

describe("two faces together", () => {
  it("names a hero both seats play, by title", () => {
    expect(crossProblem(face(["a"]), face(["c"]), nameOf)).toBe("Both of you play Aragorn. No two players use the same hero.");
    expect(crossProblem(face(["a"]), face(["b"]), nameOf)).toBeNull();
  });
  it("names a card only one player may hold", () => {
    expect(crossProblem(face(["a"], ["u"]), face(["b"], ["u"]), nameOf)).toBe("Unique Ally can be in the deck of one player only.");
    expect(crossProblem(face(["a"], ["u"]), face(["b"]), nameOf)).toBeNull();
  });
  it("names a listed card with the title of the other seat's hero, on both devices", () => {
    const told = "Aragorn is a starting hero, so no deck can hold another Aragorn.";
    expect(crossProblem(face(["b"], ["c"]), face(["a"]), nameOf)).toBe(told);
    expect(crossProblem(face(["a"]), face(["b"], ["c"]), nameOf)).toBe(told);
  });
});

describe("the waiting room", () => {
  it("waits until a second player sits, both have a deck and both are ready, then shows the room's deal time", () => {
    expect(lobbyOf(room([{}]), 0, nameOf)).toMatchObject({ dealAt: null, wait: "seat", seats: [{ you: true }, null] });
    expect(lobbyOf(room([{}, {}]), 0, nameOf).wait).toBe("decks");
    const decks = [{ hasDeck: true, face: face(["a"]) }, { hasDeck: true, face: face(["b"]) }];
    expect(lobbyOf(room(decks), 0, nameOf).wait).toBe("ready");
    const ready = decks.map((seat) => ({ ...seat, ready: true }));
    expect(lobbyOf(room(ready), 0, nameOf)).toMatchObject({ dealAt: null, wait: null });
    expect(lobbyOf({ ...room(ready), dealAt: 5000 }, 1, nameOf)).toMatchObject({ dealAt: 5000, wait: null });
    expect(lobbyOf({ ...room(decks), dealAt: 5000 }, 1, nameOf).dealAt).toBeNull();
  });

  it("asks the host to deal only in a room that sends no count (a room built before it)", () => {
    const ready = [{ hasDeck: true, ready: true, face: face(["a"]) }, { hasDeck: true, ready: true, face: face(["b"]) }];
    expect(lobbyOf(room(ready), 0, nameOf).hostDeals).toBe(true);
    expect(lobbyOf({ ...room(ready), dealAt: 5000 }, 0, nameOf).hostDeals).toBe(false);
    expect(lobbyOf(room(ready), 1, nameOf).hostDeals).toBe(false);
    expect(lobbyOf(room(ready.map((seat) => ({ ...seat, ready: false }))), 0, nameOf).hostDeals).toBe(false);
  });

  it("lets a seat mark Ready only with a deck that fits the other's", () => {
    const decks = [{ hasDeck: true, ready: true, face: face(["a"]) }, { hasDeck: true, ready: true, face: face(["b"]) }];
    expect(lobbyOf(room(decks), 1, nameOf)).toMatchObject({ canReady: true, mine: 1 });
    expect(lobbyOf(room([{}, {}]), 0, nameOf).canReady).toBe(false);
    const clash = [{ hasDeck: true, face: face(["a"]) }, { hasDeck: true, face: face(["c"]) }];
    const held = lobbyOf(room(clash), 1, nameOf);
    expect(held.canReady).toBe(false);
    expect(held.problem).toContain("Aragorn");
    expect(held.wait).toBe("cards");
  });

  it("gives a spectator no seat of its own", () => {
    expect(lobbyOf(room([{}, {}]), null, nameOf)).toMatchObject({ mine: null, canReady: false });
  });
});

describe("the deck on the wire", () => {
  it("reads a deck and refuses a value that is not one", () => {
    expect(parseOnlineDeck({ heroes: ["a"], deck: ["b"], side: [], ringBearer: null })).not.toBeNull();
    expect(parseOnlineDeck({ heroes: [], deck: [], side: [], ringBearer: null })).toBeNull();
    expect(parseOnlineDeck({ heroes: ["a"], deck: [], side: [], ringBearer: null, more: 1 })).toBeNull();
  });
});
