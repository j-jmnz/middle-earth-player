// The wait the web app smoke makes after it switches the network off (webapp-smoke-settle.ts): the pure report and the failure message.
import { describe, expect, it } from "vitest";

import { answers, formatSettle, settleFailure } from "./webapp-smoke-settle.ts";

const bad = { i: 0, start: 1000, ms: 4, ok: false, error: "TypeError: Load failed" };
const good = { i: 1, start: 1110, ms: 6, ok: true, status: 200, bytes: 512 };

describe("the settle report", () => {
  it("says how long it took, how many attempts failed and the slowest", () => {
    expect(formatSettle({ ms: 230, attempts: [bad, bad, good], answered: true })).toBe("settled in 230 ms, 2 of 3 attempts failed, slowest 6 ms");
    expect(formatSettle({ ms: 12, attempts: [good], answered: true })).toBe("settled in 12 ms, 0 of 1 attempts failed, slowest 6 ms");
  });

  it("counts an answer that is not a 200 with a body as a failed attempt", () => {
    expect(answers(good)).toBe(true);
    expect(answers({ ...good, status: 404 })).toBe(false);
    expect(answers({ ...good, bytes: 0 })).toBe(false);
    expect(answers(bad)).toBe(false);
    expect(formatSettle({ ms: 5, attempts: [{ ...good, status: 404 }, good], answered: true })).toContain("1 of 2 attempts failed");
  });

  it("names the file, the time limit and the errors when the worker never answers", () => {
    const text = settleFailure({ ms: 5000, attempts: [bad, bad], answered: false }, "/manifest.webmanifest");
    expect(text).toBe("the worker did not answer /manifest.webmanifest from its cache within 5 s after the network went off: 2 attempts, all failed (TypeError: Load failed)");
  });
});
