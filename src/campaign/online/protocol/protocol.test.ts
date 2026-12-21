// The protocol's schemas (docs/architecture.md, Room server, Protocol): a message of each kind parses, an extra field or a wrong shape does not, and the folder imports nothing of the engine or the UI.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { MAX_INTENT_BYTES as ENGINE_INTENT_BYTES } from "../../../rules/core/intent-schema.ts";
import { MAX_INTENT_BYTES } from "./limits.ts";
import { ClientMessageSchema, EMPTY_VIEW, EntrySchema, HelloProbeSchema, PROTOCOL_VERSION, SPOTS, ServerMessageSchema, handPlace, isEmptyView, readPlace, scrubSignal, tablePlace, type ClientMessage } from "./index.ts";

const digest = { n: 3, online: "0123456789abcdef", table: 42 };
const clientSamples: ClientMessage[] = [
  { type: "hello", protocol: PROTOCOL_VERSION, open: { scenarioId: "a-journey-to-rhosgobel", difficulty: "Normal", engineVersion: 27, isPublic: false, announce: false, options: { openHands: false, spectators: true } } },
  { type: "hello", protocol: PROTOCOL_VERSION, open: { scenarioId: "a-journey-to-rhosgobel", difficulty: "Easy", engineVersion: 27, isPublic: true, announce: false, options: { openHands: false, spectators: false }, startingResources: 3 } },
  { type: "deck", deck: { heroes: ["x"] } },
  { type: "ready", ready: true },
  { type: "deal" },
  { type: "resume", last: 0, digest: null },
  { type: "intent", base: 4, id: "i-1", intent: { type: "Pass" } },
  { type: "answers", base: 4, items: [{ id: "a-1", intent: { type: "Pass" } }] },
  { type: "digest", world: "w1", items: [digest, { n: 4, refused: true }] },
  { type: "undo", base: 4, id: "u-1", takes: 4, quiet: true },
  { type: "option", base: 4, id: "o-1", option: "openHands", value: true },
  { type: "resign", base: 4, id: "r-1" },
  { type: "reply", base: 4, id: "p-1", proposal: 5, ok: true },
  { type: "signal", n: 4, data: { k: "v", l: "c:i4", p: null, o: "h", d: { at: "h:i9", x: 0.5, y: 0.125 } } },
  { type: "signal", n: 4, data: { k: "p", at: "c:i4" } },
  { type: "signal", n: 4, data: { k: "s", on: "engaged:1" } },
  { type: "signal", n: 4, data: { k: "a", what: "pass" } },
  { type: "signal", n: 4, data: { k: "a", what: null } },
  { type: "repairDigest", item: digest },
  { type: "stateCopy", n: 4, state: { a: [1] } },
  { type: "stateCheck", n: 4, ok: true },
  { type: "stampReport", stamp: { engine: 28, world: "w2" }, clean: true },
  { type: "report", report: { version: 1, scenarioId: "a-journey-to-rhosgobel", difficulty: null, seed: 3, decks: [{}, {}], startN: 0, entries: [], digests: [digest], faults: [{ kind: "difference", n: 3, reason: "digest" }], stamp: { engine: 28, world: "w2" }, roomStamp: null } },
];

describe("client messages", () => {
  it.each(clientSamples.map((message) => [message.type, message] as const))("reads %s", (_, message) => {
    expect(ClientMessageSchema.safeParse(JSON.parse(JSON.stringify(message))).success).toBe(true);
  });

  it("refuses an extra field, a wrong type and an unknown kind", () => {
    expect(ClientMessageSchema.safeParse({ type: "ready", ready: true, extra: 1 }).success).toBe(false);
    expect(ClientMessageSchema.safeParse({ type: "ready", ready: "yes" }).success).toBe(false);
    expect(ClientMessageSchema.safeParse({ type: "shout", text: "hi" }).success).toBe(false);
    expect(ClientMessageSchema.safeParse({ type: "intent", base: 1, id: "has space", intent: {} }).success).toBe(false);
    expect(ClientMessageSchema.safeParse({ type: "undo", base: 1, id: "u", takes: 1, quiet: false }).success).toBe(false);
  });

  it("reads a hello with no options, or with one missing, as hands closed", () => {
    const bare = { scenarioId: "a-journey-to-rhosgobel", difficulty: "Normal", engineVersion: 27, isPublic: false };
    const none = ClientMessageSchema.parse({ type: "hello", protocol: PROTOCOL_VERSION, open: bare });
    expect(none.type === "hello" && none.open?.options).toEqual({ openHands: false, spectators: false });
    const part = ClientMessageSchema.parse({ type: "hello", protocol: PROTOCOL_VERSION, open: { ...bare, options: { spectators: true } } });
    expect(part.type === "hello" && part.open?.options).toEqual({ openHands: false, spectators: true });
    expect(ClientMessageSchema.safeParse({ type: "hello", protocol: PROTOCOL_VERSION, open: { ...bare, options: { openHands: "yes" } } }).success).toBe(false);
  });

  it("reads only the version of a hello of another protocol", () => {
    const future = { type: "hello", protocol: PROTOCOL_VERSION + 1, somethingNew: [1] };
    expect(ClientMessageSchema.safeParse(future).success).toBe(false);
    expect(HelloProbeSchema.safeParse(future).success).toBe(true);
  });
});

describe("server messages", () => {
  it("reads a refusal, an entry and a page", () => {
    const entry = { n: 1, seat: 0, id: "i-1", kind: "intent", intent: { type: "Pass" } };
    expect(EntrySchema.safeParse(entry).success).toBe(true);
    expect(ServerMessageSchema.safeParse({ type: "refused", reason: "protocol", update: "app" }).success).toBe(true);
    expect(ServerMessageSchema.safeParse({ type: "entries", from: 1, entries: [entry], last: true }).success).toBe(true);
    expect(ServerMessageSchema.safeParse({ type: "refused", reason: "nonsense" }).success).toBe(false);
  });
});

describe("the folder", () => {
  it("imports nothing but zod and its own files", () => {
    for (const file of readdirSync(import.meta.dirname).filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))) {
      const imports = [...readFileSync(path.join(import.meta.dirname, file), "utf8").matchAll(/from "([^"]+)"/g)].map((match) => match[1]);
      for (const from of imports) expect(from === "zod" || from?.startsWith("./"), `${file} imports ${from}`).toBe(true);
    }
  });
});

describe("the intent limit", () => {
  // The protocol folder imports nothing of the engine, so it holds its own number; the engine's schema refuses an intent over the same size.
  it("is the engine's own", () => {
    expect(MAX_INTENT_BYTES).toBe(ENGINE_INTENT_BYTES);
  });
});

describe("signals", () => {
  it("reads a place as where and which card, and names a hand card only on request", () => {
    expect(tablePlace("i4")).toBe("c:i4");
    expect(handPlace("i4", false)).toBe("h");
    expect(handPlace("i4", true)).toBe("h:i4");
    expect(readPlace("c:i4")).toEqual({ where: "table", id: "i4" });
    expect(readPlace("h")).toEqual({ where: "hand", id: null });
    expect(readPlace("h:i4")).toEqual({ where: "hand", id: "i4" });
  });

  it("drops a hand card's instance in every field unless Open hands is on", () => {
    const view = { k: "v" as const, l: "h:i1", p: "c:i2", o: "h:i3", d: { at: "h:i4", x: 0.1, y: 0.2 } };
    expect(scrubSignal(view, false)).toEqual({ k: "v", l: "h", p: "c:i2", o: "h", d: { at: "h", x: 0.1, y: 0.2 } });
    expect(scrubSignal(view, true)).toBe(view);
    expect(scrubSignal({ k: "p", at: "h:i1" }, false)).toEqual({ k: "p", at: "h" });
  });

  it("passes a place and an armed button on as they are, whatever Open hands says", () => {
    const spot = { k: "s" as const, on: "staging" as const };
    const armed = { k: "a" as const, what: "pass" as const };
    expect(scrubSignal(spot, false)).toBe(spot);
    expect(scrubSignal(armed, false)).toBe(armed);
  });

  it("names a place of the table from a closed list, never a coordinate", () => {
    for (const on of SPOTS) expect(ClientMessageSchema.safeParse({ type: "signal", n: 1, data: { k: "s", on } }).success).toBe(true);
    for (const data of [{ k: "s", on: "hand" }, { k: "s", on: "deck:2" }, { k: "s", on: "staging", x: 0.5 }, { k: "s", x: 0.2, y: 0.3 }, { k: "a", what: "quit" }, { k: "a" }, { k: "a", what: "pass", extra: 1 }]) {
      expect(ClientMessageSchema.safeParse({ type: "signal", n: 1, data }).success).toBe(false);
    }
  });

  it("holds the empty view", () => {
    expect(isEmptyView(EMPTY_VIEW)).toBe(true);
    expect(isEmptyView({ ...EMPTY_VIEW, l: "c:i1" })).toBe(false);
  });

  it("refuses a place with a long id, a zone or a space, and a number out of the canvas", () => {
    const base = { type: "signal", n: 1 };
    for (const data of [{ k: "p", at: "c:" + "a".repeat(13) }, { k: "p", at: "z:staging" }, { k: "p", at: "c:i 1" }, { k: "v", l: null, p: null, o: null, d: { at: "c:i1", x: -0.1, y: 0 } }]) {
      expect(ClientMessageSchema.safeParse({ ...base, data }).success).toBe(false);
    }
  });
});
