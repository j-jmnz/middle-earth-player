import { describe, expect, it } from "vitest";

import { parseReturn, RETURN_MAX_AGE_MS, returnable } from "./resume";

const CODE = "A".repeat(22);

describe("the place an update returns to", () => {
  it("accepts only an online table's route", () => {
    expect(returnable(`/online/${CODE}`)).toBe(true);
    for (const path of ["/", "/online/short", `/online/${CODE}/x`, `/settings`, `//evil.example/${CODE}`, `/online/${CODE}?claim=1`]) expect(returnable(path)).toBe(false);
  });

  it("reads a fresh row and drops a stale, malformed or future one", () => {
    const path = `/online/${CODE}`;
    expect(parseReturn({ path, at: 1000 }, 1000 + 5000)).toBe(path);
    expect(parseReturn({ path, at: 1000 }, 1000 + RETURN_MAX_AGE_MS + 1)).toBeNull();
    expect(parseReturn({ path, at: 10 * 60_000 }, 1000)).toBeNull();
    expect(parseReturn({ path: "/settings", at: 1000 }, 2000)).toBeNull();
    expect(parseReturn("x", 0)).toBeNull();
    expect(parseReturn({ path }, 0)).toBeNull();
  });
});
