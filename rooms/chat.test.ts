// Table chat in the room (docs/architecture.md, Room server, Chat relay; docs/online-chat-duties.md): the rules before a first line, a line cleaned and passed to both seats and no spectator, the length and the rate, the
// bounded buffer that survives a sleep, a block that hides a seat's lines without a word, a ban and its check, and a report read from the room's own lines.
import { describe, expect, it } from "vitest";

import { CHAT_BUFFER, CHAT_REPEAT_MS, MAX_CHAT_CHARS, RATES, type BanNotice, type ClientMessage } from "../src/campaign/online/protocol/index.ts";
import { CHAT_CHECK_MS, seatChatOf } from "./chat.ts";
import { Harness, SPEC, startedGame, type Client } from "./test-kit.ts";

const line = (text: string): ClientMessage => ({ type: "chat", text });
const WATCHED = { ...SPEC, options: { openHands: false, spectators: true } };

/** Alice and Bob at a dealt table, both with the rules accepted. */
function chatting(options: { watched?: boolean } = {}) {
  const h = new Harness();
  h.chatOf = { alice: { accepted: true }, bob: { accepted: true } };
  const alice = h.client("alice");
  const bob = h.client("bob");
  h.connect(alice, { open: options.watched ? WATCHED : SPEC });
  h.connect(bob);
  const watcher = h.client("watcher");
  if (options.watched) h.connect(watcher, { watch: true });
  return { h, alice, bob, watcher };
}
const textOf = (line: { text: string } | { say: string } | undefined): string | undefined => (line === undefined ? undefined : "text" in line ? line.text : line.say);
const texts = (h: Harness, client: Client) => h.got(client, "chat").map((message) => ("text" in message.message ? message.message.text : message.message.say));

describe("the rules", () => {
  it("refuse a line before the seat accepted them, and accepting tells the account server and the seat", () => {
    const h = new Harness();
    const alice = h.client("alice");
    const bob = h.client("bob");
    h.connect(alice, { open: SPEC });
    h.connect(bob);
    expect(h.last(alice, "joined")?.you).toMatchObject({ role: "seat", chat: { accepted: false, ban: null } });
    h.say(alice, line("hello"));
    expect(h.refusals(alice)).toContain("chat_rules");
    h.say(alice, { type: "chatAccept" });
    expect(h.chatAccepts).toEqual([alice.publicId]);
    expect(h.last(alice, "chatState")?.chat.accepted).toBe(true);
    h.say(alice, line("hello"));
    expect(texts(h, bob)).toEqual(["hello"]);
  });

  it("are known from the ticket of a seat that accepted them before", () => {
    const { h, alice } = chatting();
    expect(h.last(alice, "joined")?.you).toMatchObject({ chat: { accepted: true } });
  });
});

describe("a line", () => {
  it("goes to both seats with an id, a seat and the room's time, and to no spectator", () => {
    const { h, alice, bob, watcher } = chatting({ watched: true });
    h.say(alice, line("I take the Hill Troll."));
    for (const client of [alice, bob]) expect(h.last(client, "chat")?.message).toEqual({ id: 1, seat: 0, at: h.now, text: "I take the Hill Troll." });
    expect(h.got(watcher, "chat")).toHaveLength(0);
    expect(h.got(watcher, "chatLog")).toHaveLength(0);
    h.say(bob, line("Good."));
    expect(h.last(alice, "chat")?.message.id).toBe(2);
  });

  it("is refused from a spectator, which also gets no way to report or accept", () => {
    const { h, watcher } = chatting({ watched: true });
    h.say(watcher, line("hi"));
    h.say(watcher, { type: "chatAccept" });
    expect(h.refusals(watcher)).toEqual(["spectator", "spectator"]);
  });

  it("is cleaned: no control, invisible or bidirectional character, one space, trimmed", () => {
    const { h, alice, bob } = chatting();
    h.say(alice, line("  a\u0000b\u200bc\u202edef\n\n  g \u2066h  "));
    expect(texts(h, bob)).toEqual(["abcdef g h"]);
  });

  it("is refused when nothing is left after the cleaning, and cut at the limit", () => {
    const { h, alice, bob } = chatting();
    h.say(alice, line("\u200b\u200b \n"));
    expect(h.refusals(alice)).toEqual(["bad_message"]);
    h.say(alice, line("x".repeat(MAX_CHAT_CHARS + 50)));
    expect(texts(h, bob)[0]).toHaveLength(MAX_CHAT_CHARS);
  });

  it("is refused by the schema when far too long, and a link stays plain text", () => {
    const { h, alice, bob } = chatting();
    h.sayText(alice, JSON.stringify({ type: "chat", text: "x".repeat(MAX_CHAT_CHARS * 4 + 1) }));
    expect(h.refusals(alice)).toEqual(["bad_message"]);
    h.say(alice, line("see https://example.org/a"));
    expect(texts(h, bob)).toEqual(["see https://example.org/a"]);
  });

  it("drops the same text sent twice within a moment, and takes it again later", () => {
    const { h, alice, bob } = chatting();
    h.say(alice, line("hi"));
    h.say(alice, line("hi"));
    expect(texts(h, bob)).toEqual(["hi"]);
    h.advance(CHAT_REPEAT_MS + 1);
    h.say(alice, line("hi"));
    expect(texts(h, bob)).toEqual(["hi", "hi"]);
  });

  it("is refused past the rate with `rate`, and the window opens again", () => {
    const { h, alice } = chatting();
    for (let at = 0; at < RATES.chat.max; at += 1) h.say(alice, line(`line ${at}`));
    expect(h.refusals(alice)).toEqual([]);
    h.say(alice, line("one more"));
    expect(h.refusals(alice)).toEqual(["rate"]);
    h.advance(RATES.chat.windowMs);
    h.say(alice, line("later"));
    expect(h.refusals(alice)).toEqual(["rate"]);
  });

  it("is chat and not a move: the log, the stamp and the proposal do not change", () => {
    const { h, alice } = chatting();
    const before = { log: h.room.log, stamp: h.room.head?.stamp, proposal: h.room.head?.proposal };
    h.say(alice, line("hi"));
    expect({ log: h.room.log, stamp: h.room.head?.stamp, proposal: h.room.head?.proposal }).toEqual(before);
  });
});

describe("the buffer", () => {
  it("holds the newest lines only, in storage too, and a seat that comes back reads them", () => {
    const { h, alice, bob } = chatting();
    for (let at = 1; at <= CHAT_BUFFER + 10; at += 1) {
      h.advance(RATES.chat.windowMs);
      h.say(alice, line(`line ${at}`));
    }
    expect(h.room.chat).toHaveLength(CHAT_BUFFER);
    expect(h.room.chat[0]?.id).toBe(11);
    expect(h.storage.chat).toEqual(h.room.chat);
    h.reconnect(bob);
    const log = h.last(bob, "chatLog")?.messages ?? [];
    expect(log).toHaveLength(CHAT_BUFFER);
    expect(textOf(log.at(-1))).toBe(`line ${CHAT_BUFFER + 10}`);
  });

  it("is deleted with the table", () => {
    const { h, alice, bob } = chatting();
    h.say(alice, line("hi"));
    h.say(bob, { type: "ready", ready: false });
    h.say(alice, { type: "closeTable" });
    expect(h.room.chat).toEqual([]);
    expect(h.storage.chat).toEqual([]);
  });
});

describe("a block", () => {
  it("from the ticket hides the other seat's lines and tells that seat nothing", () => {
    const h = new Harness();
    const alice = h.client("alice");
    const bob = h.client("bob");
    h.chatOf = { alice: { accepted: true }, bob: { accepted: true, blocked: [alice.publicId] } };
    h.connect(alice, { open: SPEC });
    h.connect(bob);
    h.say(alice, line("hello"));
    h.say(bob, line("hi"));
    expect(texts(h, bob)).toEqual(["hi"]);
    expect(texts(h, alice)).toEqual(["hello", "hi"]);
    expect(h.refusals(alice)).toEqual([]);
    h.reconnect(bob);
    expect(h.last(bob, "chatLog")?.messages.map((message) => textOf(message))).toEqual(["hi"]);
  });

  it("made at the table hides the lines from then on, and only for the other seat's public id", () => {
    const { h, alice, bob } = chatting();
    h.say(bob, { type: "chatBlock", publicId: "x".repeat(22) });
    expect(h.refusals(bob)).toEqual(["bad_message"]);
    h.say(bob, { type: "chatBlock", publicId: alice.publicId });
    h.say(alice, line("hello"));
    expect(texts(h, bob)).toEqual([]);
    expect(texts(h, alice)).toEqual(["hello"]);
  });
});

describe("a ban", () => {
  const ban: BanNotice = { scope: "chat", reason: "abuse", text: "Insults.", until: null };

  it("from the ticket refuses the line and tells the seat the sentence", () => {
    const h = new Harness();
    h.chatOf = { alice: { accepted: true, ban }, bob: { accepted: true } };
    const alice = h.client("alice");
    const bob = h.client("bob");
    h.connect(alice, { open: SPEC });
    h.connect(bob);
    expect(h.last(alice, "joined")?.you).toMatchObject({ chat: { ban } });
    h.say(alice, line("hello"));
    expect(h.refusals(alice)).toEqual(["chat_banned"]);
    expect(h.last(alice, "chatState")?.chat.ban).toEqual(ban);
    expect(texts(h, bob)).toEqual([]);
  });

  it("ends at its time", () => {
    const { h, alice } = chatting();
    h.advance(CHAT_CHECK_MS);
    h.banOf = { alice: { ...ban, until: h.now + 1000 } };
    h.say(alice, line("first"));
    expect(h.last(alice, "chatState")?.chat.ban?.until).toBeGreaterThan(0);
    h.advance(2000);
    h.say(alice, line("second"));
    expect(h.refusals(alice)).toEqual([]);
  });

  it("placed while the seat is connected holds within a minute: the room asks the account server and tells the seat", () => {
    const { h, alice, bob } = chatting();
    h.advance(CHAT_CHECK_MS);
    h.say(alice, line("one"));
    expect(h.chatChecks).toEqual([alice.publicId]);
    h.banOf = { alice: ban };
    h.advance(CHAT_CHECK_MS + RATES.chat.windowMs);
    h.say(alice, line("two"));
    expect(h.chatChecks).toHaveLength(2);
    expect(h.last(alice, "chatState")?.chat.ban).toEqual(ban);
    h.say(alice, line("three"));
    expect(h.refusals(alice)).toEqual(["chat_banned"]);
    expect(texts(h, bob)).toEqual(["one", "two"]);
  });

  it("from online play closes a seat that only plays: its move asks the account server once a minute", () => {
    const { h, alice, bob } = startedGame();
    h.say(alice, { type: "intent", base: 0, id: "a1", intent: {} });
    expect(h.chatChecks).toEqual([]);
    h.advance(CHAT_CHECK_MS);
    h.banOf = { alice: { ...ban, scope: "play" } };
    h.say(bob, { type: "intent", base: 1, id: "b1", intent: {} });
    expect(h.chatChecks).toEqual([bob.publicId]);
    expect(alice.closed).toBeNull();
    h.advance(CHAT_CHECK_MS);
    h.say(alice, { type: "intent", base: 2, id: "a2", intent: {} });
    expect(h.chatChecks).toEqual([bob.publicId, alice.publicId]);
    expect(alice.closed).toBe("banned");
  });

  it("from online play closes the seat's sockets with `banned`", () => {
    const { h, alice } = chatting();
    h.advance(CHAT_CHECK_MS);
    h.banOf = { alice: { ...ban, scope: "play" } };
    h.say(alice, line("one"));
    expect(alice.closed).toBe("banned");
  });
});

describe("a report", () => {
  it("is read from the room's own lines: the picked ones and the twenty before the first, never the client's text", () => {
    const { h, alice, bob } = chatting();
    for (let at = 1; at <= 30; at += 1) {
      h.advance(RATES.chat.windowMs);
      h.say(at % 2 === 0 ? alice : bob, line(`line ${at}`));
    }
    const ids = h.room.chat.filter((message) => message.seat === 0).slice(-2).map((message) => message.id);
    h.say(bob, { type: "chatReport", report: { about: alice.publicId, ids, reason: "abuse", note: "  rude  " } });
    expect(h.last(bob, "chatReported")).toBeDefined();
    const [report] = h.chatReports;
    expect(report?.reported.publicId).toBe(alice.publicId);
    expect(report?.reporter.publicId).toBe(bob.publicId);
    expect(report?.note).toBe("rude");
    expect(report?.messages.filter((message) => message.picked).map((message) => message.id)).toEqual(ids);
    expect(report?.messages.filter((message) => !message.picked)).toHaveLength(20);
    expect(report?.messages.map((message) => message.text)).toContain("line 30");
  });

  it("refuses a pick of the reporter's own line and an unknown id; a name alone is allowed", () => {
    const { h, alice, bob } = chatting();
    h.say(alice, line("mine"));
    h.say(bob, line("his"));
    h.say(alice, { type: "chatReport", report: { about: bob.publicId, ids: [], reason: "other" } });
    expect(h.chatReports).toHaveLength(1);
    expect(h.chatReports[0]?.messages).toEqual([]);
    h.say(alice, { type: "chatReport", report: { about: bob.publicId, ids: [1], reason: "spam" } });
    h.say(alice, { type: "chatReport", report: { about: bob.publicId, ids: [99], reason: "spam" } });
    h.say(alice, { type: "chatReport", report: { about: alice.publicId, ids: [], reason: "spam" } });
    expect(h.refusals(alice)).toEqual(["bad_message", "bad_message", "rate"]);
  });

  it("is limited to a few in an hour, and the reported seat is told nothing", () => {
    const { h, alice, bob } = chatting();
    for (let at = 0; at < RATES.chatReport.max + 1; at += 1) h.say(alice, { type: "chatReport", report: { about: bob.publicId, ids: [], reason: "other" } });
    expect(h.chatReports).toHaveLength(RATES.chatReport.max);
    expect(h.refusals(alice)).toEqual(["rate"]);
    expect(h.inbox(bob).filter((message) => message.type !== "room" && message.type !== "presence" && message.type !== "joined")).toEqual([]);
  });

  it("is refused from a spectator", () => {
    const { h, alice, watcher } = chatting({ watched: true });
    h.say(watcher, { type: "chatReport", report: { about: alice.publicId, ids: [], reason: "other" } });
    expect(h.refusals(watcher)).toEqual(["spectator"]);
  });
});

describe("a ticket with no chat state", () => {
  it("reads as rules not accepted, no ban and no block (an account server deployed before the chat)", () => {
    expect(seatChatOf(undefined, "other", 5)).toEqual({ accepted: false, ban: null, hides: false, checkedAt: 5 });
  });
});
