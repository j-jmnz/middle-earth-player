// The seat tiles stack on a narrow window at a large text size, and sit side by side otherwise.
import { describe, expect, it } from "vitest";

import { stackSeats } from "./layout";

describe("the seat tiles' layout", () => {
  it("sits side by side on a phone at the default size and on a wide window", () => {
    expect(stackSeats(390, 1, 1)).toBe(false);
    expect(stackSeats(844, 1.5, 1)).toBe(false);
    expect(stackSeats(360, 1, 1)).toBe(false);
  });

  it("stacks on a narrow phone at a large text size or interface scale", () => {
    expect(stackSeats(390, 1.3, 1)).toBe(true);
    expect(stackSeats(390, 1, 1.25)).toBe(true);
    expect(stackSeats(320, 1, 1)).toBe(true);
  });
});
