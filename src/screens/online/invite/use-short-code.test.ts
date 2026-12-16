// The ask for the host's short code: it goes again while the room's row is not written, and stops with the screen.
import { describe, expect, it } from "vitest";

import { reply, signedInIo } from "../../account/test-io";
import { fetchShortCode, SHORT_CODE_RETRY_MS, SHORT_CODE_TRIES, type ShortCodeState } from "./use-short-code";

const CODE = "B".repeat(22);
const row = { code: CODE, state: "open", isPublic: false, scenarioId: "a-knife-in-the-dark", difficulty: null, hostConnected: true, updatedAt: 1, mySeat: 0, other: null };
const settle = async (): Promise<void> => {
  for (let index = 0; index < 20; index += 1) await Promise.resolve();
};

function run(answers: unknown[]) {
  const timers: { run: () => void; ms: number; live: boolean }[] = [];
  const done: ShortCodeState[] = [];
  let at = 0;
  const start = async () => {
    const io = await signedInIo({ fetch: async () => reply(200, { rooms: [answers[Math.min(at++, answers.length - 1)]] }) });
    return fetchShortCode({
      io,
      room: CODE,
      done: (state) => done.push(state),
      later: (fn, ms) => {
        const timer = { run: fn, ms, live: true };
        timers.push(timer);
        return () => (timer.live = false);
      },
    });
  };
  return { start, timers, done, calls: () => at };
}

describe("fetchShortCode", () => {
  it("answers at once when the list carries the code", async () => {
    const k = run([{ ...row, shortCode: "K7M2QD" }]);
    await k.start();
    await settle();
    expect(k.done).toEqual([{ kind: "ready", code: "K7M2QD" }]);
    expect(k.timers).toEqual([]);
  });

  it("asks again after a pause while the row has no code, then gives it", async () => {
    const k = run([row, { ...row, shortCode: "K7M2QD" }]);
    await k.start();
    await settle();
    expect(k.done).toEqual([]);
    expect(k.timers[0]?.ms).toBe(SHORT_CODE_RETRY_MS);
    k.timers[0]?.run();
    await settle();
    expect(k.done).toEqual([{ kind: "ready", code: "K7M2QD" }]);
  });

  it("gives up after its tries, and stops when the screen is left", async () => {
    const k = run([row]);
    await k.start();
    for (let index = 1; index < SHORT_CODE_TRIES; index += 1) {
      await settle();
      k.timers.at(-1)?.run();
    }
    await settle();
    expect(k.done).toEqual([{ kind: "none" }]);
    expect(k.calls()).toBe(SHORT_CODE_TRIES);
    const second = run([row]);
    const stop = await second.start();
    await settle();
    stop();
    expect(second.timers.every((timer) => !timer.live)).toBe(true);
  });
});
