// The wait the web app smoke makes after it switches the network off (webapp-smoke-settle.ts): the pure report and the failure message.
import { describe, expect, it } from "vitest";

import { answers, backFailure, formatSettle, settleFailure } from "./webapp-smoke-settle.ts";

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

  it("names the check, the attempt, the time and the error when the worker rejects the request", () => {
    const text = settleFailure("large file", { ...bad, i: 0, ms: 4 }, "/manifest.webmanifest");
    expect(text).toContain("large file: the worker's answer for /manifest.webmanifest from its cache, with the network off, was rejected: TypeError: Load failed (settle attempt 1, after 4 ms)");
    expect(text).toContain("a fault of the worker or of respondWith");
  });

  it("names a wrong answer by its status and size", () => {
    expect(settleFailure("saved game", { ...good, status: 404, bytes: 7 }, "/m")).toContain("answered 404 with 7 bytes (settle attempt 2");
  });

  it("names the check and each kind of failed ask when the network does not come back for the page", () => {
    expect(backFailure("music", [bad, bad, { ...good, status: 404, bytes: 7 }], "/m")).toBe("music: with the network on again, the page got no answer for /m in 5000 ms (3 attempts: TypeError: Load failed | status 404, 7 bytes)");
  });
});
