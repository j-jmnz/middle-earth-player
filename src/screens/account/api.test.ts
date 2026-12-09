// The calls (api.ts) over a fetch the test gives: what is sent, what is read, and every way a call refuses.
import { afterEach, describe, expect, it, vi } from "vitest";

import { collectGrant, downloadOnline, endOnServer, FILE_MAX_BYTES, FILE_TIMEOUT_MS, JSON_MAX_BYTES, JSON_TIMEOUT_MS, makeLink, putOnline, readOnline, whoAmI } from "./api";
import { ACCOUNT_HOST } from "./host";
import { NOW, reply, signedInIo, testIo } from "./test-io";

const facts = { revision: "r1", changedAt: 100, size: 5, client: "web", appVersion: "1.0.0", uploadedAt: 200, previous: null };

afterEach(() => vi.useRealTimers());

describe("what a call sends", () => {
  it("posts the verifier and the claim as JSON with no token, and reads a session grant", async () => {
    const seen: { url: string; init: Record<string, unknown> }[] = [];
    const io = testIo({
      fetch: async (url, init) => {
        seen.push({ url, init });
        return reply(200, { kind: "session", token: "tok", expiresAt: 9, label: "Frodo", provider: "discord", providers: ["discord"] });
      },
    });
    const result = await collectGrant(io, "v".repeat(43), "CLAIM");
    expect(result).toMatchObject({ ok: true, value: { kind: "session", token: "tok" } });
    expect(seen[0]?.url).toBe(`${ACCOUNT_HOST}/session`);
    expect(seen[0]?.init["method"]).toBe("POST");
    expect(JSON.parse(String(seen[0]?.init["body"]))).toEqual({ verifier: "v".repeat(43), claim: "CLAIM" });
    expect(seen[0]?.init["headers"]).toEqual({ "content-type": "application/json" });
  });

  it("sends the stored token as a bearer header on a signed-in call, and nothing when there is none", async () => {
    const headers: unknown[] = [];
    const io = await signedInIo({
      fetch: async (_url, init) => {
        headers.push(init.headers);
        return reply(200, { providers: ["google"], expiresAt: 5 });
      },
    });
    expect(await whoAmI(io)).toEqual({ ok: true, value: { providers: ["google"], expiresAt: 5 } });
    expect(headers).toEqual([{ authorization: "Bearer tok" }]);
    const signedOut = testIo({ fetch: async () => reply(200, {}) });
    expect(await whoAmI(signedOut)).toEqual({ ok: false, refusal: { reason: "unauthorized" } });
  });

  it("puts the file with the revision, the change time, the client and the version in the query, and no `replace`", async () => {
    const urls: string[] = [];
    const io = await signedInIo({
      fetch: async (url, init) => {
        urls.push(url);
        expect(init.body).toBeInstanceOf(Uint8Array);
        return reply(200, { save: facts });
      },
    });
    const bytes = new Uint8Array([1, 2, 3]);
    expect(await putOnline(io, bytes, { base: null, changedAt: 1234.6 })).toEqual({ ok: true, value: facts });
    await putOnline(io, bytes, { base: "r0", changedAt: 99 });
    expect(urls[0]).toBe(`${ACCOUNT_HOST}/save?base=none&changedAt=1235&client=phone&appVersion=1.2.3`);
    expect(urls[1]).toBe(`${ACCOUNT_HOST}/save?base=r0&changedAt=99&client=phone&appVersion=1.2.3`);
  });
});

describe("what a call reads", () => {
  it("reads the online facts, or null for none", async () => {
    expect(await readOnline(await signedInIo({ fetch: async () => reply(200, { save: facts }) }))).toEqual({ ok: true, value: { save: facts } });
    expect(await readOnline(await signedInIo({ fetch: async () => reply(200, { save: null }) }))).toEqual({ ok: true, value: { save: null } });
  });

  it("downloads the file with its revision and time", async () => {
    const io = await signedInIo({ fetch: async () => reply(200, new Uint8Array([9, 8]), { "x-revision": "r5", "x-changed-at": "77" }) });
    const result = await downloadOnline(io);
    expect(result.ok && [...result.value.bytes]).toEqual([9, 8]);
    expect(result.ok && result.value.revision).toBe("r5");
  });

  it("refuses an answer that is not what the server documents, whatever its status", async () => {
    for (const body of [{ save: { revision: 3 } }, { nothing: true }, "text", null]) {
      const io = await signedInIo({ fetch: async () => reply(200, body) });
      expect(await readOnline(io)).toEqual({ ok: false, refusal: { reason: "bad_answer" } });
    }
    const noHeaders = await signedInIo({ fetch: async () => reply(200, new Uint8Array([1])) });
    expect(await downloadOnline(noHeaders)).toEqual({ ok: false, refusal: { reason: "bad_answer" } });
    const notJson = await signedInIo({ fetch: async () => new Response("<html>proxy</html>", { status: 200 }) });
    expect(await readOnline(notJson)).toEqual({ ok: false, refusal: { reason: "bad_answer" } });
  });
});

describe("how a call refuses", () => {
  it("names the server's error, a rate limit with its wait, and a conflict with the online facts", async () => {
    const answer = (status: number, body: unknown, headers?: Record<string, string>) => signedInIo({ fetch: async () => reply(status, body, headers) });
    expect(await putOnline(await answer(413, { error: "too_large", message: "m" }), new Uint8Array(1), { base: null, changedAt: 1 })).toEqual({ ok: false, refusal: { reason: "too_large" } });
    expect(await putOnline(await answer(422, { error: "not_a_backup", message: "m" }), new Uint8Array(1), { base: null, changedAt: 1 })).toEqual({ ok: false, refusal: { reason: "not_a_backup" } });
    expect(await makeLink(await answer(429, { error: "rate_limited", message: "m" }, { "retry-after": "120" }))).toEqual({ ok: false, refusal: { reason: "rate_limited", retryAfter: 120 } });
    expect(await putOnline(await answer(409, { error: "conflict", message: "m", save: facts }), new Uint8Array(1), { base: "r0", changedAt: 1 })).toEqual({ ok: false, refusal: { reason: "conflict", online: facts } });
    expect(await collectGrant(testIo({ fetch: async () => reply(404, { error: "not_ready", message: "m" }) }), "v".repeat(43), "x")).toEqual({ ok: false, refusal: { reason: "not_ready" } });
    expect(await readOnline(await answer(500, { error: "internal", message: "m" }))).toEqual({ ok: false, refusal: { reason: "failed" } });
    expect(await readOnline(await answer(502, null))).toEqual({ ok: false, refusal: { reason: "failed" } });
  });

  it("is offline when the request cannot be made", async () => {
    const io = await signedInIo({
      fetch: async () => {
        throw new TypeError("Network request failed");
      },
    });
    expect(await readOnline(io)).toEqual({ ok: false, refusal: { reason: "offline" } });
    expect((await io.tokens.read()).token).toBe("tok");
  });

  it("drops a request that outlasts its limit, a shorter one for JSON than for a file", async () => {
    vi.useFakeTimers();
    const hang = (_url: string, init: { signal: AbortSignal }) => new Promise<never>((_, reject) => init.signal.addEventListener("abort", () => reject(new Error("aborted"))));
    const io = await signedInIo({ fetch: hang });
    const json = readOnline(io);
    await vi.advanceTimersByTimeAsync(JSON_TIMEOUT_MS);
    expect(await json).toEqual({ ok: false, refusal: { reason: "timeout" } });
    const file = downloadOnline(io);
    await vi.advanceTimersByTimeAsync(JSON_TIMEOUT_MS + 1);
    let settled = false;
    void file.then(() => (settled = true));
    await vi.advanceTimersByTimeAsync(0);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(FILE_TIMEOUT_MS);
    expect(await file).toEqual({ ok: false, refusal: { reason: "timeout" } });
  });
});

describe("a 401", () => {
  it("on a signed-in call clears the token and moves the session to ended, whatever the call was", async () => {
    for (const call of [whoAmI, makeLink, readOnline, endOnServer, downloadOnline]) {
      const io = await signedInIo({ fetch: async () => reply(401, { error: "unauthorized", message: "m" }) });
      expect(await call(io)).toEqual({ ok: false, refusal: { reason: "unauthorized" } });
      expect(io.session.getState().state).toEqual({ kind: "ended" });
      const stored = await io.tokens.read();
      expect(stored).toMatchObject({ token: null, label: null, providers: [] });
    }
  });

  it("forgets the sync state with the token, so another account never reads it, and keeps the switch", async () => {
    const io = await signedInIo({ fetch: async () => reply(401, { error: "unauthorized", message: "m" }) });
    await io.tokens.merge({ revision: "r1", marker: "m1", auto: true });
    await readOnline(io);
    expect(await io.tokens.read()).toMatchObject({ token: null, revision: null, marker: null, uploadedAt: null, auto: true });
  });

  it("on a call with no session (the sign-in's own) changes nothing", async () => {
    const io = testIo({ fetch: async () => reply(401, { error: "unauthorized", message: "m" }) });
    await collectGrant(io, "v".repeat(43), "x");
    expect(io.session.getState().state).toEqual({ kind: "signed-out" });
  });
});

describe("the clock", () => {
  it("is the io's", () => {
    expect(testIo().now()).toBe(NOW);
  });
});

describe("the answer's body", () => {
  // A response whose headers arrive and whose body never ends, as a broken server's does.
  const stalled = (): Response => ({ status: 200, headers: new Headers(), json: () => new Promise(() => undefined), arrayBuffer: () => new Promise(() => undefined) }) as unknown as Response;

  it("is dropped at the time limit, so the call answers `timeout` and nothing waits for ever", async () => {
    vi.useFakeTimers();
    const io = await signedInIo({ fetch: async () => stalled() });
    const pending = readOnline(io);
    await vi.advanceTimersByTimeAsync(JSON_TIMEOUT_MS + 1);
    expect(await pending).toEqual({ ok: false, refusal: { reason: "timeout" } });
  });

  it("is not read when its declared length is over the limit, and is dropped when it turns out longer", async () => {
    const declared = await signedInIo({ fetch: async () => reply(200, { save: null }, { "content-length": String(JSON_MAX_BYTES + 1) }) });
    expect(await readOnline(declared)).toEqual({ ok: false, refusal: { reason: "bad_answer" } });
    const long = await signedInIo({ fetch: async () => reply(200, { save: null, padding: "x".repeat(JSON_MAX_BYTES) }) });
    expect(await readOnline(long)).toEqual({ ok: false, refusal: { reason: "bad_answer" } });
    const file = await signedInIo({ fetch: async () => reply(200, new Uint8Array(4), { "x-revision": "r", "x-changed-at": "1", "content-length": String(FILE_MAX_BYTES + 1) }) });
    expect(await downloadOnline(file)).toEqual({ ok: false, refusal: { reason: "bad_answer" } });
  });
});

describe("a streamed answer", () => {
  // A body that never ends: every read gives 1 KiB. The reader stops at the limit and cancels the rest.
  function endless() {
    const state = { reads: 0, cancelled: false };
    const response = {
      status: 200,
      headers: new Headers(),
      body: {
        getReader: () => ({
          read: async () => ((state.reads += 1), { done: false, value: new Uint8Array(1024) }),
          cancel: async () => void (state.cancelled = true),
        }),
      },
      arrayBuffer: () => new Promise<ArrayBuffer>(() => undefined),
      json: () => new Promise(() => undefined),
    } as unknown as Response;
    return { state, response };
  }

  it("is read in pieces and cancelled at the size limit, not read to its end", async () => {
    const { state, response } = endless();
    const io = await signedInIo({ fetch: async () => response });
    expect(await readOnline(io)).toEqual({ ok: false, refusal: { reason: "bad_answer" } });
    expect(state.cancelled).toBe(true);
    expect(state.reads).toBeLessThanOrEqual(JSON_MAX_BYTES / 1024 + 1);
  });

  it("is joined whole when it is within the limit", async () => {
    const piece = new TextEncoder().encode(JSON.stringify({ save: null }));
    let sent = 0;
    const response = { status: 200, headers: new Headers(), body: { getReader: () => ({ read: async () => (sent++ === 0 ? { done: false, value: piece } : { done: true }), cancel: async () => undefined }) }, arrayBuffer: async () => new ArrayBuffer(0), json: async () => null } as unknown as Response;
    const io = await signedInIo({ fetch: async () => response });
    expect(await readOnline(io)).toEqual({ ok: true, value: { save: null } });
  });
});

describe("a link grant", () => {
  it("sends the stored token with the claim, so the server can tell the session that asked for the link, and a 401 to it ends nothing", async () => {
    const headers: unknown[] = [];
    const io = await signedInIo({
      fetch: async (_url, init) => {
        headers.push(init.headers);
        return reply(401, { error: "unauthorized" });
      },
    });
    expect((await collectGrant(io, "v".repeat(43), "CLAIM")).ok).toBe(false);
    expect(headers).toEqual([{ "content-type": "application/json", authorization: "Bearer tok" }]);
    expect((await io.tokens.read()).token).toBe("tok");
  });
});
