// The radio group's keys (radio-keys.ts).
import { describe, expect, it } from "vitest";

import { radioKey } from "./radio-keys.ts";

describe("radioKey", () => {
  it("moves along the group and stops at its ends", () => {
    expect(radioKey("ArrowDown", 0, 4)).toBe(1);
    expect(radioKey("ArrowRight", 2, 4)).toBe(3);
    expect(radioKey("ArrowDown", 3, 4)).toBe(3);
    expect(radioKey("ArrowUp", 2, 4)).toBe(1);
    expect(radioKey("ArrowLeft", 0, 4)).toBe(0);
  });

  it("starts from the ends when none is chosen", () => {
    expect(radioKey("ArrowDown", -1, 4)).toBe(0);
    expect(radioKey("ArrowUp", -1, 4)).toBe(0);
  });

  it("jumps with Home and End, and leaves every other key to the page", () => {
    expect(radioKey("Home", 2, 4)).toBe(0);
    expect(radioKey("End", 1, 4)).toBe(3);
    for (const key of ["Tab", " ", "Enter", "a", "PageDown"]) expect(radioKey(key, 1, 4)).toBeNull();
    expect(radioKey("ArrowDown", 0, 0)).toBeNull();
  });
});
