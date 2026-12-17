import { describe, expect, it } from "vitest";

import { waitForAnswer } from "./wait-for-answer.ts";

describe("waitForAnswer", () => {
  it("returns at the first accepted status without waiting", async () => {
    const sleeps: number[] = [];
    const answers = [0, 522, 426];
    const got = await waitForAnswer("u", (status) => status === 426, { ask: async () => answers.shift() ?? 0, sleep: async (ms) => void sleeps.push(ms), gapMs: 7 });
    expect(got).toEqual({ ok: true, status: 426 });
    expect(sleeps).toEqual([7, 7]);
  });

  it("gives the last status after the last try and does not wait after it", async () => {
    const sleeps: number[] = [];
    let asked = 0;
    const got = await waitForAnswer("u", () => false, { tries: 3, ask: async () => 500 + asked++, sleep: async (ms) => void sleeps.push(ms) });
    expect(got).toEqual({ ok: false, status: 502 });
    expect(asked).toBe(3);
    expect(sleeps).toHaveLength(2);
  });
});
