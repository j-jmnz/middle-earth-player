// Every limit of Decisions, by kind of message (docs/architecture.md, Room server, Limits), and the order the room reads a message in.
import { MAX_BATCH_BYTES, MAX_BATCH_ITEMS, MAX_DECK_BYTES, MAX_INTENT_BYTES, MAX_MESSAGE_BYTES, MAX_STATE_COPY_BYTES, RATES } from "../src/campaign/online/protocol/index.ts";
import { describe, expect, it } from "vitest";

import { digestOf, Harness, SPEC, startedGame } from "./test-kit.ts";

const blob = (bytes: number): string => "x".repeat(bytes);

describe("sizes", () => {
  it("refuses an intent over 4 KB and takes one at 4 KB", () => {
    const { h, alice } = startedGame();
    const exact = blob(MAX_INTENT_BYTES - 2);
    h.say(alice, { type: "intent", base: 0, id: "big", intent: blob(MAX_INTENT_BYTES) });
    expect(h.last(alice, "refused")).toEqual({ type: "refused", reason: "too_big", id: "big" });
    h.say(alice, { type: "intent", base: 0, id: "fits", intent: exact });
    expect(h.room.log).toHaveLength(1);
    expect(h.counts.filter((metric) => metric === "refused")).toHaveLength(1);
  });

  it("refuses a run of automatic answers over 32 KB, over 60 intents and with an intent over 4 KB", () => {
    const { h, alice } = startedGame();
    const items = (count: number, size: number) => Array.from({ length: count }, (_, at) => ({ id: `r${at}`, intent: blob(size) }));
    h.say(alice, { type: "answers", base: 0, items: items(7, MAX_INTENT_BYTES - 10) });
    expect(h.room.log).toHaveLength(7);
    h.advance(1000);
    h.say(alice, { type: "answers", base: 7, items: Array.from({ length: 9 }, (_, at) => ({ id: `s${at}`, intent: blob(MAX_INTENT_BYTES - 10) })) });
    expect(h.last(alice, "refused")?.reason).toBe("too_big");
    expect(MAX_BATCH_BYTES).toBe(32 * 1024);
    h.say(alice, { type: "answers", base: 7, items: [{ id: "one", intent: blob(MAX_INTENT_BYTES) }] });
    expect(h.last(alice, "refused")).toEqual({ type: "refused", reason: "too_big", id: "one" });
    h.say(alice, { type: "answers", base: 7, items: [{ id: "dup", intent: 1 }, { id: "dup", intent: 2 }] });
    expect(h.last(alice, "refused")).toEqual({ type: "refused", reason: "bad_message", id: "dup" });
    expect(h.room.log).toHaveLength(7);
    h.sayText(alice, JSON.stringify({ type: "answers", base: 7, items: Array.from({ length: MAX_BATCH_ITEMS + 1 }, (_, at) => ({ id: `t${at}`, intent: 1 })) }));
    expect(h.last(alice, "refused")?.reason).toBe("bad_message");
    h.say(alice, { type: "answers", base: 7, items: items(MAX_BATCH_ITEMS, 1).map((item, at) => ({ ...item, id: `u${at}` })) });
    expect(h.room.log).toHaveLength(7 + MAX_BATCH_ITEMS);
  });

  it("refuses a deck over 16 KB", () => {
    const lobby = new Harness();
    const a = lobby.client("alice");
    lobby.connect(a, { open: SPEC });
    lobby.say(a, { type: "deck", deck: blob(MAX_DECK_BYTES) });
    expect(lobby.last(a, "refused")?.reason).toBe("too_big");
    lobby.say(a, { type: "deck", deck: blob(MAX_DECK_BYTES - 10) });
    expect(lobby.room.decks[0]).not.toBeNull();
  });

  it("refuses a state copy over 128 KB", () => {
    const { h, alice, bob } = startedGame();
    h.say(alice, { type: "intent", base: 0, id: "a1", intent: {} });
    h.say(alice, { type: "digest", items: [digestOf(1)] });
    h.say(bob, { type: "digest", items: [digestOf(1, "00000000000000bb", 1)] });
    h.say(alice, { type: "repairDigest", item: digestOf(1) });
    h.say(bob, { type: "repairDigest", item: digestOf(1, "00000000000000bb", 1) });
    h.say(alice, { type: "stateCopy", n: 1, state: blob(MAX_STATE_COPY_BYTES) });
    expect(h.last(alice, "refused")?.reason).toBe("too_big");
    h.say(alice, { type: "stateCopy", n: 1, state: blob(MAX_STATE_COPY_BYTES - 10) });
    expect(h.last(bob, "rebase")?.base.n).toBe(1);
  });

  it("closes a socket whose message is over the largest size, without reading it", () => {
    const { h, alice } = startedGame();
    h.sayText(alice, `{not json ${blob(MAX_MESSAGE_BYTES)}`);
    expect(alice.closed).toBe("too_big");
  });

  it("refuses a message of a kind it does not know, a message with an extra field and a hello twice", () => {
    const { h, alice } = startedGame();
    h.sayText(alice, JSON.stringify({ type: "shout", text: "hi" }));
    h.sayText(alice, JSON.stringify({ type: "ready", ready: true, extra: 1 }));
    h.sayText(alice, JSON.stringify({ type: "hello", protocol: 1 }));
    expect(h.refusals(alice)).toEqual(["bad_message", "bad_message", "bad_message"]);
  });
});

describe("rates", () => {
  it("allows twenty intents a second, refuses the rest of the second and allows more in the next", () => {
    const { h, alice } = startedGame();
    for (let at = 0; at < RATES.intent.max; at += 1) h.say(alice, { type: "intent", base: at, id: `i${at}`, intent: 0 });
    expect(h.room.log).toHaveLength(20);
    h.say(alice, { type: "intent", base: 20, id: "i20", intent: 0 });
    expect(h.last(alice, "refused")).toEqual({ type: "refused", reason: "rate", id: "i20" });
    expect(h.room.log).toHaveLength(20);
    h.advance(RATES.intent.windowMs);
    h.say(alice, { type: "intent", base: 20, id: "i20", intent: 0 });
    expect(h.room.log).toHaveLength(21);
  });

  it("counts the two seats apart and a run of answers as one message", () => {
    const { h, alice, bob } = startedGame();
    for (let at = 0; at < RATES.intent.max; at += 1) h.say(alice, { type: "intent", base: at, id: `a${at}`, intent: 0 });
    h.say(bob, { type: "answers", base: 20, items: [{ id: "b1", intent: 0 }, { id: "b2", intent: 0 }] });
    expect(h.room.log).toHaveLength(22);
  });

  it("allows twenty digest messages and ten control messages a second", () => {
    const { h, alice } = startedGame();
    for (let at = 0; at < RATES.digest.max + 1; at += 1) h.say(alice, { type: "digest", items: [digestOf(99)] });
    expect(h.refusals(alice)).toEqual(["rate"]);
    h.advance(1000);
    for (let at = 0; at < RATES.control.max + 1; at += 1) h.say(alice, { type: "resume", last: 0, digest: null });
    expect(h.refusals(alice)).toEqual(["rate", "rate"]);
  });

  it("counts every message of a socket against a hundred a second before it reads it", () => {
    const { h, alice } = startedGame();
    h.advance(1000);
    for (let at = 0; at < RATES.flood.max + 2; at += 1) h.say(alice, { type: "resume", last: 0, digest: null });
    expect(h.room.rates[alice.socket]?.["flood"]?.count).toBe(RATES.flood.max + 2);
    expect(h.refusals(alice)).toHaveLength(RATES.flood.max + 2 - RATES.control.max);
    expect(new Set(h.refusals(alice))).toEqual(new Set(["rate"]));
  });
});
