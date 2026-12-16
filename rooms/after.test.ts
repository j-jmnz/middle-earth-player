// After the game in the room (docs/architecture.md, Room server, After the game; docs/online-chat-duties.md, Thanks after a game): the seat's pick for the next table travels with `again`, and a thanks is one of three ids, once a game for a seat,
// kept in the head, read by the other seat only (and not by a seat that hides the giver), never by a spectator, and sent only to a client that asked with `phrases=1`. An older client is sent no `after` (its strict schema would refuse it).
import { describe, expect, it } from "vitest";

import { RoomViewSchema, THANKS, type RoomView } from "../src/campaign/online/protocol/index.ts";
import { Harness, SPEC, startedGame, type Client } from "./test-kit.ts";

const NEXT = "A".repeat(22);
const PICK = { scenarioId: "journey-along-the-anduin", difficulty: "Normal", keep: true };
const WATCHED = { ...SPEC, options: { openHands: false, spectators: true } };
const thank = (say: (typeof THANKS)[number] = "goodPartner") => ({ type: "thank" as const, say });
const afterOf = (h: Harness, client: Client): RoomView["after"] => h.last(client, "room")?.room.after;

describe("Play again with a pick", () => {
  it("keeps the pick with the code and tells both seats that read it", () => {
    const { h, alice, bob } = startedGame({ phrases: [true, true] });
    h.say(alice, { type: "again", code: NEXT, pick: PICK });
    expect(afterOf(h, bob)?.pick).toEqual(PICK);
    expect(h.last(alice, "room")?.room.next).toBe(NEXT);
    expect(h.last(bob, "room")?.room.next).toBe(NEXT);
  });

  it("is a picture without `after` for an older client, whose `again` carries no pick", () => {
    const { h, alice, bob } = startedGame({ phrases: [true, false] });
    h.say(bob, { type: "again", code: NEXT });
    expect(h.last(alice, "room")?.room.after?.pick).toBeUndefined();
    expect(h.last(alice, "room")?.room.after).toBeDefined();
    expect(h.last(bob, "room")?.room ?? {}).not.toHaveProperty("after");
    expect(JSON.stringify(h.inbox(bob))).not.toContain('"after"');
  });

  it("stays valid for the picture's schema", () => {
    const { h, alice } = startedGame({ phrases: [true, true] });
    h.say(alice, { type: "again", code: NEXT, pick: PICK });
    expect(RoomViewSchema.safeParse(h.last(alice, "room")?.room).success).toBe(true);
  });
});

describe("a thanks", () => {
  it("is refused before the deal", () => {
    const h = new Harness();
    const alice = h.client("alice");
    h.connect(alice, { open: SPEC, phrases: true });
    h.say(alice, thank());
    expect(h.refusals(alice)).toEqual(["not_started"]);
  });

  it("is kept by the giving seat and read by both seats", () => {
    const { h, alice, bob } = startedGame({ phrases: [true, true] });
    h.say(alice, thank("goodPlans"));
    expect(afterOf(h, bob)?.thanks).toEqual(["goodPlans", null]);
    expect(afterOf(h, alice)?.thanks).toEqual(["goodPlans", null]);
    h.say(bob, thank("patientTeacher"));
    expect(afterOf(h, alice)?.thanks).toEqual(["goodPlans", "patientTeacher"]);
  });

  it("is one a game for a seat: a second is refused and changes nothing", () => {
    const { h, alice, bob } = startedGame({ phrases: [true, true] });
    h.say(alice, thank("goodPlans"));
    h.say(alice, thank("goodPartner"));
    expect(h.refusals(alice)).toEqual(["no_change"]);
    expect(afterOf(h, bob)?.thanks).toEqual(["goodPlans", null]);
  });

  it("is an id of the closed list, and nothing else", () => {
    const { h, alice } = startedGame({ phrases: [true, true] });
    h.sayText(alice, JSON.stringify({ type: "thank", say: "badPartner" }));
    h.sayText(alice, JSON.stringify({ type: "thank", say: "good partner" }));
    expect(h.refusals(alice)).toEqual(["bad_message", "bad_message"]);
    expect(afterOf(h, alice)?.thanks ?? [null, null]).toEqual([null, null]);
  });

  it("is refused for a spectator, and a spectator reads none", () => {
    const { h, alice } = startedGame({ spec: WATCHED, phrases: [true, true] });
    const watcher = h.client("watcher");
    h.connect(watcher, { watch: true, phrases: true });
    h.say(watcher, thank());
    expect(h.refusals(watcher)).toEqual(["spectator"]);
    h.say(alice, thank("goodPartner"));
    expect(afterOf(h, watcher)?.thanks).toEqual([null, null]);
    h.reconnect(watcher);
    expect(h.last(watcher, "joined")?.room.after?.thanks).toEqual([null, null]);
  });

  it("is not read by a seat that blocked the giver, and the giver is not told", () => {
    const { h, alice, bob } = startedGame({ phrases: [true, true] });
    h.say(bob, { type: "chatBlock", publicId: alice.publicId });
    h.say(alice, thank("goodPartner"));
    expect(h.refusals(alice)).toEqual([]);
    expect(afterOf(h, alice)?.thanks).toEqual(["goodPartner", null]);
    expect(afterOf(h, bob)?.thanks).toEqual([null, null]);
    // A block from the ticket hides it as well, on a return.
    h.chatOf = { alice: { accepted: true }, bob: { accepted: true, blocked: [alice.publicId] } };
    h.reconnect(bob);
    expect(h.last(bob, "joined")?.room.after?.thanks).toEqual([null, null]);
  });

  it("is not given by a seat that blocked the other", () => {
    const { h, alice, bob } = startedGame({ phrases: [true, true] });
    h.say(bob, { type: "chatBlock", publicId: alice.publicId });
    h.say(bob, thank());
    expect(h.refusals(bob)).toEqual(["not_allowed"]);
    expect(afterOf(h, alice)?.thanks).toEqual([null, null]);
  });

  it("is kept with the room: a seat that comes back reads it", () => {
    const { h, alice, bob } = startedGame({ phrases: [true, true] });
    h.say(alice, thank("patientTeacher"));
    h.reconnect(bob);
    expect(h.last(bob, "joined")?.room.after?.thanks).toEqual(["patientTeacher", null]);
  });

  it("is sent to no client that did not ask for it, and an older seat's picture holds none", () => {
    const { h, alice, bob } = startedGame({ phrases: [true, false] });
    h.say(alice, thank());
    expect(JSON.stringify(h.inbox(bob))).not.toContain("thanks");
    expect(JSON.stringify(h.inbox(bob))).not.toContain("goodPartner");
  });
});
