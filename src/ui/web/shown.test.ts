// Whether an element is on screen (shown.ts): what checkVisibility says, and shown where the browser lacks it.
import { describe, expect, it } from "vitest";

import { shown } from "./shown.ts";

describe("shown", () => {
  it("follows checkVisibility, and counts an element as shown without it", () => {
    expect(shown({ checkVisibility: () => false })).toBe(false);
    expect(shown({ checkVisibility: () => true })).toBe(true);
    expect(shown({})).toBe(true);
  });

  it("asks the browser to count a hidden element as not shown", () => {
    // A screen under a pushed one is displayed and hidden (page-styles.ts), which checkVisibility counts only when asked.
    expect(shown({ checkVisibility: (options) => options?.visibilityProperty !== true })).toBe(false);
  });
});
