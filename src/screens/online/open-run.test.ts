// The steps before a table opens (docs/brief.md, Screens): the standing with the account server and the display name.
import { describe, expect, it } from "vitest";

import { reply, signedInIo, testIo } from "../account/test-io";
import { saveName, standingOf } from "./open-run";

const ID = "A".repeat(22);

describe("the standing", () => {
  it("is ready with a name, asks for a name with none, and asks to sign in with no session", async () => {
    expect(await standingOf(await signedInIo({ fetch: async () => reply(200, { publicId: ID, displayName: "Frodo", nextChangeAt: null }) }), true)).toEqual({ kind: "ready", publicId: ID, name: "Frodo" });
    expect(await standingOf(await signedInIo({ fetch: async () => reply(200, { publicId: ID, displayName: null, nextChangeAt: null }) }), true)).toEqual({ kind: "name" });
    expect(await standingOf(testIo(), true)).toEqual({ kind: "sign-in" });
  });

  it("asks to sign in when the server ends the session, and says what failed otherwise", async () => {
    expect(await standingOf(await signedInIo({ fetch: async () => reply(401, { error: "unauthorized" }) }), true)).toEqual({ kind: "sign-in" });
    expect(await standingOf(await signedInIo({ fetch: async () => reply(503, { error: "unavailable" }) }), true)).toMatchObject({ kind: "say" });
  });

  it("sends nothing while online play is not live", async () => {
    let calls = 0;
    const io = await signedInIo({ fetch: async () => (calls++, reply(200, {})) });
    expect(await standingOf(io, false)).toMatchObject({ kind: "say" });
    expect(await saveName(io, "Frodo", false)).toMatchObject({ ok: false });
    expect(calls).toBe(0);
  });
});

describe("the display name", () => {
  it("is saved trimmed", async () => {
    let body = "";
    const io = await signedInIo({ fetch: async (_url, init) => ((body = String(init.body)), reply(200, { publicId: ID, displayName: "Frodo", nextChangeAt: null })) });
    expect(await saveName(io, "  Frodo ", true)).toEqual({ ok: true });
    expect(JSON.parse(body)).toEqual({ name: "Frodo" });
  });

  it("says which rule a refused name broke, and the other refusals in the server's words", async () => {
    const refuse = async (status: number, body: Record<string, unknown>) => saveName(await signedInIo({ fetch: async () => reply(status, body) }), "x", true);
    expect(await refuse(400, { error: "bad_request", message: "m", reason: "too_short" })).toEqual({ ok: false, text: "That name is too short. Use at least 3 characters." });
    expect(await refuse(400, { error: "bad_request", message: "m", reason: "spaces" })).toMatchObject({ ok: false, text: expect.stringContaining("one at most") });
    expect(await refuse(409, { error: "name_taken" })).toEqual({ ok: false, text: "Another player has that name, or one that looks like it. Pick another." });
    const soon = await refuse(429, { error: "name_too_soon", nextChangeAt: Date.UTC(2026, 11, 20) });
    expect(soon).toMatchObject({ ok: false, text: expect.stringContaining("a short time ago") });
  });
});
