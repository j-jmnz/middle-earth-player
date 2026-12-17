// Digests, void numbers, differences and their repair, the world hash and the stamp (docs/architecture.md, Room server).
import { describe, expect, it } from "vitest";

import { digestOf, SPEC, startedGame } from "./test-kit.ts";

const SAME = digestOf(1);
const OTHER = digestOf(1, "00000000000000bb", 8);

function twoMoves() {
  const game = startedGame();
  game.h.say(game.alice, { type: "intent", base: 0, id: "a1", intent: {} });
  game.h.say(game.bob, { type: "intent", base: 1, id: "b1", intent: {} });
  return game;
}

describe("digests", () => {
  it("stores tableDigest as the entry's check when two digests are equal, and keeps one digest waiting for the other", () => {
    const { h, alice, bob } = twoMoves();
    h.say(alice, { type: "digest", items: [SAME] });
    expect(h.room.pending[1]).toEqual({ 0: { online: SAME.online, table: 7 } });
    expect(h.storage.digests.size).toBe(1);
    h.say(bob, { type: "digest", items: [SAME] });
    expect(h.room.log[0]?.check).toBe(7);
    expect(h.storage.entries.get(1)?.check).toBe(7);
    expect(h.room.pending[1]).toBeUndefined();
    expect(h.storage.digests.size).toBe(0);
    expect(h.last(alice, "checked")).toEqual({ type: "checked", n: 1, check: 7 });
    // A digest of a number already checked or not yet in the log is ignored.
    h.say(alice, { type: "digest", items: [SAME, digestOf(9)] });
    expect(h.room.pending).toEqual({});
  });

  it("marks a number void when both engines refused the intent, and counts it", () => {
    const { h, alice, bob } = twoMoves();
    h.say(alice, { type: "digest", items: [{ n: 2, refused: true }] });
    h.say(bob, { type: "digest", items: [{ n: 2, refused: true }] });
    expect(h.room.log[1]?.void).toBe(true);
    expect(h.last(alice, "void")).toEqual({ type: "void", n: 2 });
    expect(h.counts).toContain("void");
    expect(h.room.head?.repair).toBeNull();
  });

  it("takes one refusal and one digest as a difference", () => {
    const { h, alice, bob } = twoMoves();
    h.say(alice, { type: "digest", items: [{ n: 2, refused: true }] });
    h.say(bob, { type: "digest", items: [digestOf(2)] });
    expect(h.room.head?.repair).toMatchObject({ n: 2, stage: "replay" });
  });
});

describe("a difference", () => {
  it("stops intents, asks both to replay and goes on when the two digests then agree", () => {
    const { h, alice, bob } = twoMoves();
    h.say(alice, { type: "digest", world: "w1", items: [SAME] });
    h.say(bob, { type: "digest", world: "w1", items: [OTHER] });
    expect(h.counts).toContain("difference");
    expect(h.last(alice, "repair")).toEqual({ type: "repair", n: 1, stage: "replay" });
    expect(h.last(bob, "room")?.room.repair).toEqual({ n: 1, stage: "replay" });
    h.say(alice, { type: "intent", base: 2, id: "a2", intent: {} });
    expect(h.last(alice, "refused")?.reason).toBe("repair");
    h.say(alice, { type: "repairDigest", item: SAME });
    h.say(bob, { type: "repairDigest", item: SAME });
    expect(h.last(alice, "repair")).toEqual({ type: "repair", n: 1, stage: "done", how: "replay" });
    expect(h.room.head?.repair).toBeNull();
    expect(h.room.head?.copyUsed).toBe(false);
    expect(h.room.log[0]?.check).toBe(7);
    expect(h.counts).toContain("repair");
    h.say(alice, { type: "intent", base: 2, id: "a2", intent: {} });
    expect(h.room.log).toHaveLength(3);
  });

  it("takes the host's state copy as the game's new start, once, and the guest's check ends the repair", () => {
    const { h, alice, bob } = twoMoves();
    h.say(alice, { type: "digest", items: [SAME] });
    h.say(bob, { type: "digest", items: [OTHER] });
    h.say(alice, { type: "repairDigest", item: SAME });
    h.say(bob, { type: "repairDigest", item: OTHER });
    expect(h.last(bob, "repair")).toEqual({ type: "repair", n: 1, stage: "state" });
    h.say(bob, { type: "stateCopy", n: 2, state: { guest: true } });
    expect(h.last(bob, "refused")?.reason).toBe("not_host");
    h.say(alice, { type: "stateCopy", n: 0, state: { host: true } });
    expect(h.last(alice, "refused")?.reason).toBe("bad_state");
    h.say(alice, { type: "stateCopy", n: 2, state: { host: true } });
    expect(h.last(bob, "rebase")).toEqual({ type: "rebase", base: { n: 2, state: { host: true } } });
    expect(h.got(alice, "rebase")).toHaveLength(0);
    expect(h.room.head?.copyUsed).toBe(true);
    expect(h.storage.base).toEqual({ n: 2, state: { host: true } });
    h.say(alice, { type: "intent", base: 2, id: "a2", intent: {} });
    expect(h.last(alice, "refused")?.reason).toBe("repair");
    h.say(bob, { type: "stateCheck", n: 2, ok: true });
    expect(h.last(alice, "repair")).toEqual({ type: "repair", n: 1, stage: "done", how: "state" });
    h.say(alice, { type: "intent", base: 2, id: "a2", intent: {} });
    expect(h.room.log).toHaveLength(3);
    // A client that resumes after it gets the base with the first page.
    h.reconnect(bob);
    h.say(bob, { type: "resume", last: 0, digest: null });
    expect(h.last(bob, "entries")).toMatchObject({ from: 3, base: { n: 2, state: { host: true } }, last: true });
  });

  it("stops the table for both on a second difference, and on a state copy the guest could not check", () => {
    const { h, alice, bob } = twoMoves();
    h.say(alice, { type: "digest", items: [SAME] });
    h.say(bob, { type: "digest", items: [OTHER] });
    h.say(alice, { type: "repairDigest", item: SAME });
    h.say(bob, { type: "repairDigest", item: OTHER });
    h.say(alice, { type: "stateCopy", n: 2, state: {} });
    h.say(bob, { type: "stateCheck", n: 2, ok: true });
    h.say(alice, { type: "intent", base: 2, id: "a2", intent: {} });
    h.say(alice, { type: "digest", items: [digestOf(3)] });
    h.say(bob, { type: "digest", items: [digestOf(3, "00000000000000cc", 1)] });
    h.say(alice, { type: "repairDigest", item: digestOf(3) });
    h.say(bob, { type: "repairDigest", item: digestOf(3, "00000000000000cc", 1) });
    expect(h.last(alice, "stopped")).toEqual({ type: "stopped", reason: "difference" });
    expect(h.last(bob, "stopped")?.reason).toBe("difference");
    h.say(bob, { type: "intent", base: 3, id: "b2", intent: {} });
    expect(h.last(bob, "refused")?.reason).toBe("stopped");
    const failing = twoMoves();
    failing.h.say(failing.alice, { type: "digest", items: [SAME] });
    failing.h.say(failing.bob, { type: "digest", items: [OTHER] });
    failing.h.say(failing.alice, { type: "repairDigest", item: SAME });
    failing.h.say(failing.bob, { type: "repairDigest", item: OTHER });
    failing.h.say(failing.alice, { type: "stateCopy", n: 2, state: {} });
    failing.h.say(failing.bob, { type: "stateCheck", n: 2, ok: false });
    expect(failing.h.last(failing.alice, "stopped")?.reason).toBe("check");
    // A client that comes back to a stopped table is told again.
    failing.h.reconnect(failing.bob);
    failing.h.say(failing.bob, { type: "resume", last: 2, digest: null });
    expect(failing.h.last(failing.bob, "stopped")?.reason).toBe("check");
  });

  it("holds the digests of later numbers while a repair is open and settles them when it ends", () => {
    const { h, alice, bob } = twoMoves();
    h.say(alice, { type: "digest", items: [SAME, digestOf(2, "00000000000000dd", 5)] });
    h.say(bob, { type: "digest", items: [OTHER] });
    h.say(bob, { type: "digest", items: [digestOf(2, "00000000000000dd", 5)] });
    expect(h.room.log[1]?.check).toBeUndefined();
    h.say(alice, { type: "repairDigest", item: SAME });
    h.say(bob, { type: "repairDigest", item: SAME });
    expect(h.room.log[0]?.check).toBe(7);
    expect(h.room.log[1]?.check).toBe(5);
  });

  it("tells a seat that comes back during a repair what to do, and takes the digest of the right number only", () => {
    const { h, alice, bob } = twoMoves();
    h.say(alice, { type: "digest", items: [SAME] });
    h.say(bob, { type: "digest", items: [OTHER] });
    h.reconnect(bob);
    h.say(bob, { type: "resume", last: 2, digest: null });
    expect(h.last(bob, "repair")).toEqual({ type: "repair", n: 1, stage: "replay" });
    h.say(bob, { type: "repairDigest", item: digestOf(2) });
    expect(h.last(bob, "refused")?.reason).toBe("not_in_repair");
  });
});

describe("the world hash and the stamp", () => {
  it("makes the stamp whole when both seats send the same world, and stops the table when they differ", () => {
    const { h, alice, bob } = twoMoves();
    h.say(alice, { type: "digest", world: "w1", items: [SAME] });
    expect(h.room.head?.stamp).toEqual({ engine: 27, world: null });
    h.say(bob, { type: "digest", world: "w1", items: [SAME] });
    expect(h.room.head?.stamp).toEqual({ engine: 27, world: "w1" });
    expect(h.last(bob, "room")?.room.stamp).toEqual({ engine: 27, world: "w1" });
    const split = twoMoves();
    split.h.say(split.alice, { type: "digest", world: "w1", items: [SAME] });
    split.h.say(split.bob, { type: "digest", world: "w2", items: [SAME] });
    expect(split.h.last(split.alice, "stopped")?.reason).toBe("world");
  });

  it("raises the stamp only when both seats report a clean replay on one newer stamp", () => {
    const { h, alice, bob } = twoMoves();
    const newer = { engine: 28, world: "w9" };
    h.say(alice, { type: "stampReport", stamp: { engine: 27, world: "w1" }, clean: true });
    expect(h.last(alice, "refused")?.reason).toBe("no_change");
    h.say(alice, { type: "stampReport", stamp: newer, clean: true });
    expect(h.room.head?.stamp.engine).toBe(27);
    h.say(bob, { type: "stampReport", stamp: { engine: 29, world: "w9" }, clean: true });
    expect(h.room.head?.stamp.engine).toBe(27);
    h.say(bob, { type: "stampReport", stamp: newer, clean: true });
    expect(h.room.head?.stamp).toEqual(newer);
    expect(h.last(alice, "stamp")).toEqual({ type: "stamp", stamp: newer });
    expect(h.room.head?.seats.map((seat) => seat.report)).toEqual([null, null]);
  });

  it("starts a state repair at the last number both agreed on when a replay on a newer stamp did not match", () => {
    const { h, alice, bob } = twoMoves();
    h.say(alice, { type: "digest", items: [SAME] });
    h.say(bob, { type: "digest", items: [SAME] });
    h.say(bob, { type: "stampReport", stamp: { engine: 28, world: "w9" }, clean: false });
    expect(h.room.head?.repair).toEqual({ n: 1, stage: "state", digests: {} });
    expect(h.last(alice, "repair")).toEqual({ type: "repair", n: 1, stage: "state" });
    const none = twoMoves();
    none.h.say(none.bob, { type: "stampReport", stamp: { engine: 28, world: "w9" }, clean: false });
    expect(none.h.last(none.bob, "refused")?.reason).toBe("no_change");
  });
});

describe("who may send digests", () => {
  it("refuses a spectator's digest", () => {
    const { h } = startedGame({ spec: { ...SPEC, options: { openHands: false, spectators: true } } });
    const watcher = h.client("watcher");
    h.connect(watcher);
    h.say(watcher, { type: "resume", last: 0, digest: null });
    h.say(watcher, { type: "digest", items: [SAME] });
    expect(h.last(watcher, "refused")?.reason).toBe("spectator");
  });
});
