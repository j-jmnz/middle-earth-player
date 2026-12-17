// The count's seconds: three at the start, one at the end, never zero.
import { describe, expect, it } from "vitest";

import { secondsLeft } from "./count";

describe("the count's seconds", () => {
  it("counts 3, 2, 1 from the moment the stamp was seen", () => {
    expect(secondsLeft(1000, 1000)).toBe(3);
    expect(secondsLeft(1000, 1999)).toBe(3);
    expect(secondsLeft(1000, 2001)).toBe(2);
    expect(secondsLeft(1000, 3001)).toBe(1);
    expect(secondsLeft(1000, 4500)).toBe(1);
  });
});
