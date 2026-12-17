// Play again: the room keeps the first code a seat names for a new waiting room and tells both seats (docs/architecture.md, Room server, The pure room).
import { describe, expect, it } from "vitest";

import { DECK_A, DECK_B, Harness, SPEC } from "./test-kit.ts";

const NEXT = "A".repeat(22);
const OTHER = "B".repeat(22);

function dealt() {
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
  return { h, alice, bob };
}

describe("Play again", () => {
  it("is refused before the deal", () => {
    const h = new Harness();
    const alice = h.client("alice");
    h.connect(alice, { open: SPEC });
    h.say(alice, { type: "again", code: NEXT });
    expect(h.refusals(alice)).toEqual(["not_started"]);
  });

  it("tells both seats the first code and refuses a second one", () => {
    const { h, alice, bob } = dealt();
    expect(h.last(bob, "room")?.room.next).toBeUndefined();
    h.say(bob, { type: "again", code: NEXT });
    expect(h.last(alice, "room")?.room.next).toBe(NEXT);
    expect(h.last(bob, "room")?.room.next).toBe(NEXT);
    h.say(alice, { type: "again", code: OTHER });
    expect(h.refusals(alice)).toEqual(["no_change"]);
    expect(h.last(alice, "room")?.room.next).toBe(NEXT);
  });
});
