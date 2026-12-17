// The profile and room calls (api.ts) over the module's own fake fetch: what each sends, what it reads and each refusal the server documents (accounts/routes-profile.ts, routes-rooms.ts).
import { describe, expect, it } from "vitest";

import { askTicket, listRooms, putName, readProfile, resolveShortCode } from "./api";
import { ACCOUNT_HOST } from "./host";
import { reply, signedInIo, testIo } from "./test-io";

const ID = "A".repeat(22);
const CODE = "B".repeat(22);
const profile = { publicId: ID, displayName: "Frodo", nextChangeAt: null };

describe("the profile", () => {
  it("reads the public id, the name and when it may change", async () => {
    const urls: string[] = [];
    const io = await signedInIo({ fetch: async (url) => (urls.push(url), reply(200, { ...profile, nextChangeAt: 5000 })) });
    expect(await readProfile(io)).toEqual({ ok: true, value: { ...profile, nextChangeAt: 5000 } });
    expect(urls).toEqual([`${ACCOUNT_HOST}/profile`]);
    const none = await signedInIo({ fetch: async () => reply(200, { publicId: ID, displayName: null, nextChangeAt: null }) });
    expect(await readProfile(none)).toEqual({ ok: true, value: { publicId: ID, displayName: null, nextChangeAt: null } });
  });

  it("refuses an answer that is not a profile, and a call with no session sends nothing", async () => {
    const bad = await signedInIo({ fetch: async () => reply(200, { publicId: "short", displayName: "x", nextChangeAt: null }) });
    expect(await readProfile(bad)).toEqual({ ok: false, refusal: { reason: "bad_answer" } });
    expect(await readProfile(testIo())).toEqual({ ok: false, refusal: { reason: "unauthorized" } });
  });

  it("puts the name as JSON with the token", async () => {
    const seen: { url: string; init: Record<string, unknown> }[] = [];
    const io = await signedInIo({ fetch: async (url, init) => (seen.push({ url, init }), reply(200, profile)) });
    expect(await putName(io, "Frodo")).toEqual({ ok: true, value: profile });
    expect(seen[0]?.url).toBe(`${ACCOUNT_HOST}/profile/name`);
    expect(seen[0]?.init["method"]).toBe("PUT");
    expect(JSON.parse(String(seen[0]?.init["body"]))).toEqual({ name: "Frodo" });
    expect((seen[0]?.init["headers"] as Record<string, string>)["authorization"]).toBe("Bearer tok");
  });

  it("names the rule a refused name broke", async () => {
    for (const fault of ["too_short", "too_long", "characters", "spaces"] as const) {
      const io = await signedInIo({ fetch: async () => reply(400, { error: "bad_request", message: "m", reason: fault }) });
      expect(await putName(io, "x")).toEqual({ ok: false, refusal: { reason: "bad_request", fault } });
    }
    const other = await signedInIo({ fetch: async () => reply(400, { error: "bad_request", message: "m", reason: "unknown" }) });
    expect(await putName(other, "x")).toEqual({ ok: false, refusal: { reason: "bad_request" } });
  });

  it("says a name is taken, or changed too soon with the time it may change again", async () => {
    const taken = await signedInIo({ fetch: async () => reply(409, { error: "name_taken", message: "m" }) });
    expect(await putName(taken, "Sam")).toEqual({ ok: false, refusal: { reason: "name_taken" } });
    const soon = await signedInIo({ fetch: async () => reply(409, { error: "name_too_soon", message: "m", nextChangeAt: 777 }, { "retry-after": "60" }) });
    expect(await putName(soon, "Sam")).toEqual({ ok: false, refusal: { reason: "name_too_soon", nextChangeAt: 777 } });
  });
});

describe("the room ticket", () => {
  it("asks for an open ticket and for a join ticket with the room code", async () => {
    const bodies: unknown[] = [];
    const io = await signedInIo({ fetch: async (url, init) => (bodies.push([url, JSON.parse(String(init.body))]), reply(200, { ticket: "t-1", expiresAt: 60_000 })) });
    expect(await askTicket(io, { purpose: "open" })).toEqual({ ok: true, value: { ticket: "t-1", expiresAt: 60_000 } });
    await askTicket(io, { purpose: "join", room: CODE });
    expect(bodies).toEqual([
      [`${ACCOUNT_HOST}/rooms/ticket`, { purpose: "open" }],
      [`${ACCOUNT_HOST}/rooms/ticket`, { purpose: "join", room: CODE }],
    ]);
  });

  it("reads each refusal: no name, room limit and rate limit with its wait", async () => {
    const answer = (status: number, error: string, headers?: Record<string, string>) => signedInIo({ fetch: async () => reply(status, { error, message: "m" }, headers) });
    expect(await askTicket(await answer(409, "no_name"), { purpose: "open" })).toEqual({ ok: false, refusal: { reason: "no_name" } });
    expect(await askTicket(await answer(409, "room_limit"), { purpose: "open" })).toEqual({ ok: false, refusal: { reason: "room_limit" } });
    expect(await askTicket(await answer(429, "rate_limited", { "retry-after": "300" }), { purpose: "join", room: CODE })).toEqual({ ok: false, refusal: { reason: "rate_limited", retryAfter: 300 } });
    expect(await askTicket(await answer(404, "not_found"), { purpose: "join", room: CODE })).toEqual({ ok: false, refusal: { reason: "not_found" } });
  });

  it("refuses an answer with no ticket", async () => {
    const io = await signedInIo({ fetch: async () => reply(200, { expiresAt: 1 }) });
    expect(await askTicket(io, { purpose: "open" })).toEqual({ ok: false, refusal: { reason: "bad_answer" } });
  });
});

describe("the list of tables", () => {
  const row = { code: CODE, state: "playing", isPublic: false, scenarioId: "the-hunt-for-gollum", difficulty: "Normal", hostConnected: true, updatedAt: 9, mySeat: 0, other: { seat: 1, publicId: ID, displayName: "Sam" } };

  it("reads each table with the other seat", async () => {
    const urls: string[] = [];
    const io = await signedInIo({ fetch: async (url) => (urls.push(url), reply(200, { rooms: [row, { ...row, state: "open", other: null, difficulty: null }] })) });
    const result = await listRooms(io);
    expect(result.ok && result.value.map((table) => [table.state, table.other?.displayName ?? null])).toEqual([["playing", "Sam"], ["open", null]]);
    expect(urls).toEqual([`${ACCOUNT_HOST}/rooms`]);
  });

  it("reads an empty list and refuses a row that is not a table", async () => {
    expect(await listRooms(await signedInIo({ fetch: async () => reply(200, { rooms: [] }) }))).toEqual({ ok: true, value: [] });
    const bad = await signedInIo({ fetch: async () => reply(200, { rooms: [{ ...row, state: "gone" }] }) });
    expect(await listRooms(bad)).toEqual({ ok: false, refusal: { reason: "bad_answer" } });
  });

  it("ends the session on a 401 as every signed-in call does", async () => {
    const io = await signedInIo({ fetch: async () => reply(401, { error: "unauthorized", message: "m" }) });
    expect(await listRooms(io)).toEqual({ ok: false, refusal: { reason: "unauthorized" } });
    expect((await io.tokens.read()).token).toBeNull();
  });
});

describe("the short code", () => {
  it("reads the short code of a table the player hosts and null for a missing or a bad one", async () => {
    const row = { code: CODE, state: "open", isPublic: false, scenarioId: "a-knife-in-the-dark", difficulty: null, hostConnected: true, updatedAt: 1, mySeat: 0, other: null };
    const io = await signedInIo({ fetch: async () => reply(200, { rooms: [{ ...row, shortCode: "K7M2QD" }, row, { ...row, shortCode: "k7m20d" }] }) });
    const result = await listRooms(io);
    expect(result.ok && result.value.map((table) => table.shortCode)).toEqual(["K7M2QD", null, null]);
  });

  it("asks the account server for the long code of a short code and reads only a code back", async () => {
    const calls: { url: string; body: string }[] = [];
    const io = await signedInIo({ fetch: async (url, init) => (calls.push({ url, body: String(init?.body) }), reply(200, { room: CODE })) });
    expect(await resolveShortCode(io, "K7M2QD")).toEqual({ ok: true, value: CODE });
    expect(calls).toEqual([{ url: `${ACCOUNT_HOST}/rooms/resolve`, body: JSON.stringify({ code: "K7M2QD" }) }]);
    const bad = await signedInIo({ fetch: async () => reply(200, { room: "short" }) });
    expect(await resolveShortCode(bad, "K7M2QD")).toEqual({ ok: false, refusal: { reason: "bad_answer" } });
  });

  it("tells a wrong code from the limit", async () => {
    const missing = await signedInIo({ fetch: async () => reply(404, { error: "not_found", message: "m" }) });
    expect(await resolveShortCode(missing, "K7M2QD")).toEqual({ ok: false, refusal: { reason: "not_found" } });
    const limited = await signedInIo({ fetch: async () => reply(429, { error: "rate_limited", message: "m" }, { "retry-after": "120" }) });
    expect(await resolveShortCode(limited, "K7M2QD")).toEqual({ ok: false, refusal: { reason: "rate_limited", retryAfter: 120 } });
  });
});
