import { describe, expect, test } from "vitest";

import { badgeFileKey, groundKey } from "./badge-key.ts";

const files = { "three-hunters": 1, "seal-campaign": 2, "seal-emce": 3 };

describe("badgeFileKey", () => {
  test("a feat or a seal with its own file takes it", () => {
    expect(badgeFileKey("feat", "three-hunters", files)).toBe("three-hunters");
    expect(badgeFileKey("printed", "seal-emce", files)).toBe("seal-emce");
  });
  test("a printed list with no seal of its own takes the campaign seal", () => {
    expect(badgeFileKey("printed", "seal-hobbit", files)).toBe("seal-campaign");
  });
  test("an unknown feat has no badge", () => {
    expect(badgeFileKey("feat", "nope", files)).toBeNull();
    expect(badgeFileKey("printed", "nope", {})).toBeNull();
  });
  test("a ground is named by its look and size", () => {
    expect(groundKey("dark", "story")).toBe("dark-story");
  });
});
