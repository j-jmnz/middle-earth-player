// Fixed phrases in the room (docs/architecture.md, Room server, Phrases; docs/online-chat-duties.md, Fixed phrases): a phrase is an id, in the chat or on a card, never text. It goes only to a client that asked with `phrases=1` (an older
// client's strict schema would refuse it), needs no accepted rules, is not stopped by a chat ban, is never in a report, has the chat's and Point's rates, and is stored in the same bounded buffer. A public table's free text is on only while both
// seats turned it on (a seat of an older app counts as on); a private table has no such rule.
import { describe, expect, it } from "vitest";

import { CHAT_BUFFER, CHAT_PHRASES, RATES, ServerMessageSchema, type ClientMessage, type SignalData } from "../src/campaign/online/protocol/index.ts";
import { Harness, SPEC, startedGame, type Client } from "./test-kit.ts";

const say = (phrase: (typeof CHAT_PHRASES)[number]): ClientMessage => ({ type: "phrase", say: phrase });
const text = (value: string): ClientMessage => ({ type: "chat", text: value });
const free = (on: boolean): ClientMessage => ({ type: "freeText", on });
const onCard = (say: Extract<SignalData, { k: "t" }>["say"], at = "c:i4"): ClientMessage => ({ type: "signal", n: 0, data: { k: "t", at, say } });
const PUBLIC = { ...SPEC, isPublic: true };
const WATCHED = { ...SPEC, options: { openHands: false, spectators: true } };

/** Alice (host) and Bob in a waiting room; `phrases` says whether each reads phrases, `accepted` whether each accepted the chat rules. */
function lobby(options: { spec?: typeof SPEC; phrases?: readonly [boolean, boolean]; accepted?: boolean } = {}) {
  const h = new Harness();
  h.chatOf = { alice: { accepted: options.accepted !== false }, bob: { accepted: options.accepted !== false } };
  const alice = h.client("alice");
  const bob = h.client("bob");
  h.connect(alice, { open: options.spec ?? SPEC, phrases: options.phrases?.[0] ?? true });
  h.connect(bob, { phrases: options.phrases?.[1] ?? true });
  return { h, alice, bob };
}

const lines = (h: Harness, client: Client) => h.got(client, "chat").map((message) => message.message);

describe("what a client that does not read phrases is sent", () => {
  it("is a room picture without `talk`, and a client that reads them gets `talk` with each seat's reading", () => {
    const { h, alice, bob } = lobby({ phrases: [true, false] });
    expect(h.last(alice, "room")?.room.talk).toEqual({ reads: [true, false], free: [false, false] });
    expect(h.last(bob, "joined")?.room).not.toHaveProperty("talk");
    expect(h.last(bob, "room")?.room ?? {}).not.toHaveProperty("talk");
  });

  it("is no phrase line in the chat, in the log it is given on return, or on a card", () => {
    const { h, alice, bob } = startedGame({ phrases: [true, false] });
    h.say(alice, say("goodPlan"));
    h.say(alice, onCard("needHelp"));
    expect(lines(h, alice)).toEqual([expect.objectContaining({ say: "goodPlan" })]);
    expect(h.got(alice, "signal")).toHaveLength(0);
    expect(h.got(bob, "chat")).toHaveLength(0);
    expect(h.got(bob, "signal")).toHaveLength(0);
    h.chatOf = { alice: { accepted: true }, bob: { accepted: true } };
    h.reconnect(bob);
    expect(h.last(bob, "chatLog")).toBeUndefined();
    // Every message the old client got is one an older strict schema read: no `talk`, no `say`, no phrase signal.
    const wire = JSON.stringify(h.inbox(bob));
    expect(wire).not.toContain('"talk"');
    expect(wire).not.toContain('"say"');
    expect(wire).not.toContain('"k":"t"');
  });

  it("gets the text lines of a chat that holds phrases, without the phrases", () => {
    const { h, alice, bob } = startedGame({ phrases: [true, true] });
    h.chatOf = { alice: { accepted: true }, bob: { accepted: true } };
    h.reconnect(alice);
    h.say(alice, text("hello"));
    h.say(alice, say("wait"));
    h.say(alice, text("again"));
    h.reconnect(bob);
    expect(h.last(bob, "chatLog")?.messages.map((line) => ("text" in line ? line.text : line.say))).toEqual(["hello", "wait", "again"]);
  });
});

describe("a phrase in the chat", () => {
  it("goes to both seats as its id, with an id and the room's time, and needs no accepted rules", () => {
    const { h, alice, bob } = lobby({ accepted: false });
    h.say(alice, say("goodPlan"));
    for (const client of [alice, bob]) expect(h.last(client, "chat")?.message).toEqual({ id: 1, seat: 0, at: h.now, say: "goodPlan" });
    expect(h.refusals(alice)).toEqual([]);
    h.say(bob, text("hello"));
    expect(h.refusals(bob)).toContain("chat_rules");
  });

  it("is a line of the ordinary chat counter and buffer, and survives a return", () => {
    const { h, alice, bob } = lobby();
    h.say(alice, text("one"));
    h.say(bob, say("thanks"));
    expect(h.last(alice, "chat")?.message.id).toBe(2);
    h.reconnect(bob);
    expect(h.last(bob, "chatLog")?.messages).toEqual([expect.objectContaining({ id: 1, text: "one" }), expect.objectContaining({ id: 2, say: "thanks" })]);
  });

  it("is stored and read back as a phrase, never as text a player wrote", () => {
    const { h, alice } = lobby();
    h.say(alice, say("wellPlayed"));
    h.say(alice, text("\u0001wait"));
    expect(h.room.chat).toEqual([expect.objectContaining({ say: "wellPlayed" }), expect.objectContaining({ text: "wait" })]);
    expect(CHAT_BUFFER).toBeGreaterThan(2);
  });

  it("is dropped when the same seat sends the same phrase within the repeat time, and counts against the chat rate", () => {
    const { h, alice } = lobby();
    h.say(alice, say("wait"));
    h.say(alice, say("wait"));
    expect(lines(h, alice)).toHaveLength(1);
    const phrases = CHAT_PHRASES;
    for (let at = 0; at <= RATES.chat.max; at += 1) h.say(alice, say(phrases[at % phrases.length] === "wait" ? "thanks" : (phrases[at % phrases.length] ?? "thanks")));
    expect(h.refusals(alice)).toContain("rate");
  });

  it("is refused from a spectator, and a block hides it as it hides a line", () => {
    const { h, alice, bob, watcher } = (() => {
      const game = startedGame({ spec: WATCHED, phrases: [true, true] });
      const watcher = game.h.client("watcher");
      game.h.connect(watcher, { watch: true, phrases: true });
      return { ...game, watcher };
    })();
    h.say(watcher, say("wait"));
    expect(h.refusals(watcher)).toEqual(["spectator"]);
    h.say(bob, { type: "chatBlock", publicId: alice.publicId });
    h.say(alice, say("thanks"));
    expect(h.got(bob, "chat")).toHaveLength(0);
    expect(h.last(alice, "chat")?.message).toMatchObject({ say: "thanks" });
    expect(h.got(watcher, "chat")).toHaveLength(0);
  });

  it("is not stopped by a chat ban, which still stops a line of text", () => {
    const { h, alice, bob } = lobby();
    h.chatOf = { alice: { accepted: true, ban: { scope: "chat", reason: "abuse", text: "", until: null } }, bob: { accepted: true } };
    h.reconnect(alice);
    h.say(alice, text("hello"));
    expect(h.refusals(alice)).toContain("chat_banned");
    h.say(alice, say("wait"));
    expect(h.last(bob, "chat")?.message).toMatchObject({ say: "wait" });
  });
});

describe("a report", () => {
  it("cannot name a phrase, and a phrase is never in its context", () => {
    const { h, alice, bob } = lobby();
    h.say(alice, text("you are bad"));
    h.say(alice, say("thanks"));
    h.say(alice, text("really bad"));
    h.say(bob, { type: "chatReport", report: { about: alice.publicId, ids: [2], reason: "abuse" } });
    expect(h.refusals(bob)).toContain("bad_message");
    h.say(bob, { type: "chatReport", report: { about: alice.publicId, ids: [3], reason: "abuse" } });
    const sent = h.effects.filter((effect) => effect.type === "chatReport").at(-1);
    expect(sent?.type === "chatReport" ? sent.report.messages.map((line) => line.text) : null).toEqual(["you are bad", "really bad"]);
  });
});

describe("free text at a public table", () => {
  it("is off until both seats turn it on, and either turns it off at once", () => {
    const { h, alice, bob } = lobby({ spec: PUBLIC });
    h.say(alice, text("hello"));
    expect(h.refusals(alice)).toContain("not_allowed");
    h.say(alice, free(true));
    expect(h.last(bob, "room")?.room.talk?.free).toEqual([true, false]);
    h.say(alice, text("hello"));
    expect(h.refusals(alice).filter((reason) => reason === "not_allowed")).toHaveLength(2);
    h.say(bob, free(true));
    expect(h.last(alice, "room")?.room.talk?.free).toEqual([true, true]);
    h.say(alice, text("hello"));
    expect(lines(h, bob)).toEqual([expect.objectContaining({ text: "hello" })]);
    h.say(bob, free(false));
    h.say(alice, text("still there?"));
    expect(h.refusals(alice).filter((reason) => reason === "not_allowed")).toHaveLength(3);
  });

  it("does not stop a phrase, which is no free text", () => {
    const { h, alice, bob } = lobby({ spec: PUBLIC });
    h.say(alice, say("goodPlan"));
    expect(h.last(bob, "chat")?.message).toMatchObject({ say: "goodPlan" });
  });

  it("is a private table's field as it always was, whatever the switches say", () => {
    const { h, alice, bob } = lobby();
    h.say(alice, text("hello"));
    expect(lines(h, bob)).toEqual([expect.objectContaining({ text: "hello" })]);
  });

  it("counts a seat of an older app as on, since it cannot turn it on: the other seat's switch decides", () => {
    const { h, alice, bob } = lobby({ spec: PUBLIC, phrases: [true, false] });
    h.say(bob, text("hello"));
    expect(h.refusals(bob)).toContain("not_allowed");
    h.say(alice, free(true));
    h.say(bob, text("hello"));
    expect(lines(h, alice)).toEqual([expect.objectContaining({ text: "hello" })]);
    h.say(alice, text("hi"));
    expect(lines(h, bob)).toEqual([expect.objectContaining({ text: "hello" }), expect.objectContaining({ text: "hi" })]);
  });

  it("is kept by the table across a return, and a seat's own reading is updated when it returns with an older app", () => {
    const { h, alice, bob } = lobby({ spec: PUBLIC });
    h.say(alice, free(true));
    h.reconnect(alice);
    expect(h.last(alice, "joined")?.room.talk?.free).toEqual([true, false]);
    h.connect(bob, { phrases: false });
    expect(h.last(alice, "room")?.room.talk?.reads).toEqual([true, false]);
  });

  it("is sent by a seat only: a spectator's switch is refused", () => {
    const game = startedGame({ spec: { ...WATCHED, isPublic: true }, phrases: [true, true] });
    const watcher = game.h.client("watcher");
    game.h.connect(watcher, { watch: true, phrases: true });
    game.h.say(watcher, free(true));
    expect(game.h.refusals(watcher)).toEqual(["spectator"]);
  });
});

describe("a phrase on a card", () => {
  it("goes to the other seat and a spectator that read phrases, with the sender's seat and the card", () => {
    const game = startedGame({ spec: WATCHED, phrases: [true, true] });
    const watcher = game.h.client("watcher");
    game.h.connect(watcher, { watch: true, phrases: true });
    game.h.say(game.alice, onCard("takeEnemy"));
    expect(game.h.last(game.bob, "signal")).toEqual({ type: "signal", from: 0, n: 0, data: { k: "t", at: "c:i4", say: "takeEnemy" } });
    expect(game.h.last(watcher, "signal")?.data).toMatchObject({ k: "t" });
    expect(game.h.got(game.alice, "signal")).toHaveLength(0);
  });

  it("is not sent to a spectator of an older app, and stores nothing", () => {
    const game = startedGame({ spec: WATCHED, phrases: [true, true] });
    const watcher = game.h.client("watcher");
    game.h.connect(watcher, { watch: true });
    const before = { log: game.h.room.log, chat: game.h.room.chat };
    game.h.say(game.alice, onCard("needHelp"));
    expect(game.h.got(watcher, "signal")).toHaveLength(0);
    expect(game.h.room.log).toBe(before.log);
    expect(game.h.room.chat).toBe(before.chat);
  });

  it("names no card in a hand while Open hands is off", () => {
    const { h, alice, bob } = startedGame({ phrases: [true, true] });
    h.say(alice, onCard("needHelp", "h:i9"));
    expect(h.last(bob, "signal")?.data).toEqual({ k: "t", at: "h", say: "needHelp" });
  });

  it("has the Point rate: a phrase and a Point share it, and a phrase over it is dropped with no answer", () => {
    const { h, alice, bob } = startedGame({ phrases: [true, true] });
    for (let at = 0; at < RATES.point.max + 3; at += 1) h.say(alice, at % 2 === 0 ? onCard("leaveIt") : { type: "signal", n: 0, data: { k: "p", at: "c:i4" } });
    expect(h.got(bob, "signal")).toHaveLength(RATES.point.max);
    expect(h.refusals(alice)).toEqual([]);
  });

  it("is not passed to a seat that blocked the sender", () => {
    const { h, alice, bob } = startedGame({ phrases: [true, true] });
    h.say(bob, { type: "chatBlock", publicId: alice.publicId });
    h.say(alice, onCard("needHelp"));
    expect(h.got(bob, "signal")).toHaveLength(0);
  });

  it("every message the room sends parses in the room's own schema", () => {
    const { h, alice, bob } = startedGame({ phrases: [true, true] });
    h.say(alice, say("wait"));
    h.say(alice, onCard("canDefend"));
    for (const message of [...h.inbox(alice), ...h.inbox(bob)]) expect(ServerMessageSchema.safeParse(message).success).toBe(true);
  });
});
