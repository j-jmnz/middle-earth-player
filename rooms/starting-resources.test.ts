// The Starting resources house rule at a table (docs/architecture.md, Room server, House rule number; docs/brief.md, Core round): the number rides with `OpenSpec`, the room's picture and the account server's row behind the
// word `resources=1`; a client without the word never takes a place at a table that deals one, and a table as printed is the table it always was.
import { describe, expect, it } from "vitest";

import { ClientMessageSchema, OpenSpecSchema, PROTOCOL_VERSION } from "../src/campaign/online/protocol/index.ts";
import { Harness, SPEC, startedGame } from "./test-kit.ts";

const HOUSE = { ...SPEC, startingResources: 3 };
const WATCHED = { ...HOUSE, options: { openHands: false, spectators: true } };

describe("a table that deals a house rule number", () => {
  it("shows the number to a client that asked with `resources=1` and writes it to the row", () => {
    const h = new Harness();
    const alice = h.client("alice");
    const bob = h.client("bob");
    h.connect(alice, { open: HOUSE, resources: true });
    h.connect(bob, { resources: true });
    expect(h.last(alice, "joined")?.room.startingResources).toBe(3);
    expect(h.last(bob, "joined")?.room.startingResources).toBe(3);
    expect(h.rows[0]?.startingResources).toBe(3);
    expect(h.rows.at(-1)?.startingResources).toBe(3);
    expect(h.room.head?.startingResources).toBe(3);
  });

  it("never seats a guest without the word: the update-needed refusal, the socket closed and the seat left free", () => {
    const h = new Harness();
    const alice = h.client("alice");
    const bob = h.client("bob");
    h.connect(alice, { open: HOUSE, resources: true });
    h.connect(bob);
    expect(h.got(bob, "joined")).toHaveLength(0);
    expect(h.got(bob, "refused")).toEqual([{ type: "refused", reason: "protocol", update: "app" }]);
    expect(bob.closed).toBe("protocol");
    expect(h.room.head?.seats).toHaveLength(1);
    expect(alice.closed).toBeNull();
    expect(h.rows.at(-1)?.state).toBe("open");
    // The same guest with the word sits down.
    h.connect(bob, { resources: true });
    expect(h.room.head?.seats).toHaveLength(2);
  });

  it("refuses a second device of a seated account without the word and leaves the first device live", () => {
    const h = new Harness();
    const alice = h.client("alice");
    const first = h.connect(alice, { open: HOUSE, resources: true });
    const second = h.connect(alice);
    expect(h.got(alice, "refused")).toEqual([{ type: "refused", reason: "protocol", update: "app" }]);
    expect(alice.closed).toBe("protocol");
    expect(h.room.connections[second]).toBeUndefined();
    expect(h.room.connections[first]?.stage).toBe("live");
    expect(h.room.head?.seats).toHaveLength(1);
  });

  it("refuses a spectator and a returning seat without the word too", () => {
    const h = new Harness();
    const alice = h.client("alice");
    const bob = h.client("bob");
    const eve = h.client("eve");
    h.connect(alice, { open: WATCHED, resources: true });
    h.connect(bob, { resources: true });
    h.connect(eve, { watch: true });
    expect(h.refusals(eve)).toEqual(["protocol"]);
    expect(h.got(eve, "refused")[0]?.update).toBe("app");
    expect(eve.closed).toBe("protocol");
    h.feed({ type: "closed", socket: bob.socket });
    bob.inbox.length = 0;
    h.connect(bob);
    expect(h.got(bob, "joined")).toHaveLength(0);
    expect(bob.closed).toBe("protocol");
    h.connect(eve, { watch: true, resources: true });
    expect(h.last(eve, "joined")?.room.startingResources).toBe(3);
  });

  it("keeps the number through the deal, a sleep and a reconnect of a seat that asks again", () => {
    const { h, alice, bob } = startedGame({ spec: HOUSE, resources: true });
    expect(h.last(bob, "room")?.room.startingResources).toBe(3);
    h.feed({ type: "closed", socket: bob.socket });
    h.connect(bob, { resources: true });
    expect(h.last(bob, "joined")?.room.startingResources).toBe(3);
    expect(h.last(bob, "joined")?.deal).not.toBeNull();
    expect(alice.closed).toBeNull();
  });

  it("refuses a host that sends the number without the word", () => {
    const h = new Harness();
    const alice = h.client("alice");
    h.connect(alice, { open: HOUSE });
    expect(h.refusals(alice)).toEqual(["bad_message"]);
    expect(h.room.head).toBeNull();
  });
});

describe("a table as printed", () => {
  it("sends a client with the word and a client without it the same picture, with no new field", () => {
    const h = new Harness();
    const alice = h.client("alice");
    const bob = h.client("bob");
    h.connect(alice, { open: SPEC, resources: true });
    h.connect(bob);
    expect(h.last(alice, "joined")?.room).not.toHaveProperty("startingResources");
    expect(h.last(bob, "joined")?.room).not.toHaveProperty("startingResources");
    expect(bob.closed).toBeNull();
    expect(h.room.head).not.toHaveProperty("startingResources");
    expect(h.rows.at(-1)).not.toHaveProperty("startingResources");
    expect(JSON.stringify(h.rows[0])).not.toContain("tarting");
  });
});

describe("the number a client may open a table with", () => {
  const parse = (over: Record<string, unknown>) => OpenSpecSchema.safeParse({ ...SPEC, ...over }).success;

  it("takes 2 or 3 on Easy, 1 to 3 on Normal and none on Nightmare, and never the printed number", () => {
    expect([1, 2, 3].map((n) => parse({ difficulty: "Easy", startingResources: n }))).toEqual([false, true, true]);
    expect([0, 1, 2, 3].map((n) => parse({ difficulty: "Normal", startingResources: n }))).toEqual([false, true, true, true]);
    expect([0, 1, 2, 3].map((n) => parse({ difficulty: "Nightmare", startingResources: n }))).toEqual([false, false, false, false]);
    expect(parse({ difficulty: null, startingResources: 2 })).toBe(false);
    expect(parse({ difficulty: "Normal", startingResources: 4 })).toBe(false);
    expect(parse({ difficulty: "Normal", startingResources: 1.5 })).toBe(false);
    expect(parse({ difficulty: "Normal", startingResources: "2" })).toBe(false);
  });

  it("refuses a hello with a number the difficulty does not allow, and a table as printed sends none", () => {
    expect(ClientMessageSchema.safeParse({ type: "hello", protocol: PROTOCOL_VERSION, open: { ...SPEC, difficulty: "Easy", startingResources: 1 } }).success).toBe(false);
    expect(ClientMessageSchema.safeParse({ type: "hello", protocol: PROTOCOL_VERSION, open: SPEC }).success).toBe(true);
    const h = new Harness();
    const alice = h.client("alice");
    h.connect(alice, { open: SPEC, resources: true });
    expect(h.room.head?.difficulty).toBe("Normal");
  });
});
