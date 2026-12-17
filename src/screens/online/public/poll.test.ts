// The lobby's poll (public/poll.ts): one ask after another a beat apart, the first at once, a failure asked again, a session that ended not, a rate limit waited out, and nothing after stop.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { reply, signedInIo } from "../../account/test-io";
import { POLL_MS, pollPublic } from "./poll";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const empty = () => reply(200, { now: 5, tables: [] });

describe("pollPublic", () => {
  it("asks at once and again a beat after each answer, never two at a time", async () => {
    let asks = 0;
    const io = await signedInIo({ fetch: async () => (asks += 1, empty()) });
    const lists: number[] = [];
    const handle = pollPublic(io, { onList: (list) => lists.push(list.now), onFailure: () => undefined });
    await vi.advanceTimersByTimeAsync(0);
    expect(asks).toBe(1);
    await vi.advanceTimersByTimeAsync(POLL_MS);
    expect(asks).toBe(2);
    handle.now();
    handle.now();
    await vi.advanceTimersByTimeAsync(0);
    expect(asks).toBe(3);
    handle.stop();
    await vi.advanceTimersByTimeAsync(POLL_MS * 3);
    expect(asks).toBe(3);
    expect(lists).toEqual([5, 5, 5]);
  });

  it("tells a failure and asks again, and stops when the session ended", async () => {
    const answers = [reply(503, { error: "unavailable", message: "m" }), empty(), reply(401, { error: "unauthorized", message: "m" })];
    const io = await signedInIo({ fetch: async () => answers.shift() ?? empty() });
    const seen: string[] = [];
    pollPublic(io, { onList: () => seen.push("list"), onFailure: (reason) => seen.push(reason) });
    await vi.advanceTimersByTimeAsync(POLL_MS * 5);
    expect(seen).toEqual(["unavailable", "list", "unauthorized"]);
  });

  it("waits out a rate limit's Retry-After", async () => {
    let asks = 0;
    const io = await signedInIo({ fetch: async () => (asks += 1, reply(429, { error: "rate_limited", message: "m" }, { "retry-after": "40" })) });
    pollPublic(io, { onList: () => undefined, onFailure: () => undefined });
    await vi.advanceTimersByTimeAsync(39_000);
    expect(asks).toBe(1);
    await vi.advanceTimersByTimeAsync(1500);
    expect(asks).toBe(2);
  });
});
