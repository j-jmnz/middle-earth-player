// What the server says is read through checks (facts.ts, answers.ts): a wrong shape is refused, never trusted.
import { describe, expect, it } from "vitest";

import { parseFileHeaders, parseGrant, parseJoined, parseLink, parseWho } from "./answers";
import { parseFacts, parseProviders, parseSaveField } from "./facts";

const facts = { revision: "r1", changedAt: 100, size: 5, client: "web", appVersion: "1.0.0", uploadedAt: 200, previous: null };

describe("the save's facts", () => {
  it("reads a full answer and one with a safety copy", () => {
    expect(parseFacts(facts)).toEqual(facts);
    const previous = { changedAt: 50, size: 4, client: "phone", appVersion: "1.0.0", uploadedAt: 60, expiresAt: 999 };
    expect(parseFacts({ ...facts, previous })?.previous).toEqual(previous);
  });

  it("refuses a field of the wrong kind, a missing one and a malformed safety copy", () => {
    for (const bad of [null, 5, [], { ...facts, revision: "" }, { ...facts, changedAt: "100" }, { ...facts, size: -1 }, { ...facts, client: 1 }, { ...facts, previous: { size: 1 } }, { revision: "r" }]) expect(parseFacts(bad)).toBeNull();
  });

  it("reads `{ save }` as the facts, null for none, and undefined for any other shape", () => {
    expect(parseSaveField({ save: facts })).toEqual(facts);
    expect(parseSaveField({ save: null })).toBeNull();
    expect(parseSaveField({})).toBeUndefined();
    expect(parseSaveField({ save: { revision: 5 } })).toBeUndefined();
    expect(parseSaveField("x")).toBeUndefined();
  });

  it("reads the providers as a list of known ones with no repeat", () => {
    expect(parseProviders(["google", "discord"])).toEqual(["google", "discord"]);
    for (const bad of [[], ["github"], ["google", "google"], "google", null, ["google", "discord", "google"]]) expect(parseProviders(bad)).toBeNull();
  });
});

describe("the answers", () => {
  const who = { label: "Frodo", provider: "discord", providers: ["discord"] };

  it("reads the three kinds of grant", () => {
    expect(parseGrant({ kind: "session", token: "t", expiresAt: 9, ...who })).toMatchObject({ kind: "session", token: "t" });
    expect(parseGrant({ kind: "linked", ...who })).toMatchObject({ kind: "linked" });
    expect(parseGrant({ kind: "conflict", ticket: "k", expiresAt: 9, ...who, mine: facts, other: null })).toMatchObject({ kind: "conflict", ticket: "k", mine: facts, other: null });
  });

  it("refuses a grant that lacks what its kind needs", () => {
    expect(parseGrant({ kind: "session", ...who })).toBeNull();
    expect(parseGrant({ kind: "session", token: "t", expiresAt: 9, ...who, provider: "x" })).toBeNull();
    expect(parseGrant({ kind: "conflict", ticket: "k", expiresAt: 9, ...who, mine: 3, other: null })).toBeNull();
    expect(parseGrant({ kind: "other", ...who })).toBeNull();
    expect(parseGrant("session")).toBeNull();
  });

  it("reads who, the link code, the join and a file's headers, and refuses the rest", () => {
    expect(parseWho({ providers: ["google"], expiresAt: 5 })).toEqual({ providers: ["google"], expiresAt: 5 });
    expect(parseWho({ providers: [], expiresAt: 5 })).toBeNull();
    expect(parseLink({ code: "c", expiresAt: 5 })).toEqual({ code: "c", expiresAt: 5 });
    expect(parseLink({ code: "", expiresAt: 5 })).toBeNull();
    expect(parseJoined({ providers: ["google", "discord"], save: null })).toEqual({ providers: ["google", "discord"], save: null });
    expect(parseJoined({ providers: ["google"] })).toBeNull();
    const headers = (entries: Record<string, string>) => ({ get: (name: string) => entries[name] ?? null });
    expect(parseFileHeaders(headers({ "x-revision": "r", "x-changed-at": "12" }))).toEqual({ revision: "r", changedAt: 12 });
    expect(parseFileHeaders(headers({ "x-revision": "r", "x-changed-at": "soon" }))).toBeNull();
    expect(parseFileHeaders(headers({}))).toBeNull();
  });
});
