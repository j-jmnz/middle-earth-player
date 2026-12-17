// The routes whose table shows the sat-down notice in its own band (route.ts): the local, standalone and online tables; every other route gets the band above the stack.
import { describe, expect, it } from "vitest";

import { holdsOwnBand } from "./route";

describe("holdsOwnBand", () => {
  it("is true for the three tables and false for any other screen", () => {
    expect(["/table/abc", "/standalone/table/abc", "/online/table/ABC"].every(holdsOwnBand)).toBe(true);
    expect(["/scenarios", "/online/ABC", "/online/public", "/standalone/briefing/a-shadow-of-the-past", "/table/abc/extra"].some(holdsOwnBand)).toBe(false);
  });
});
