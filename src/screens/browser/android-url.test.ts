// The Android notice's download address is the README's Download for Android button (android-url.ts).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { ANDROID_APP_URL } from "./android-url";

describe("ANDROID_APP_URL", () => {
  it("is the address the README's Android button and the install guide use", () => {
    expect(readFileSync("README.md", "utf8")).toContain(`href="${ANDROID_APP_URL}"`);
    expect(readFileSync("guide/install.md", "utf8")).toContain(`](${ANDROID_APP_URL})`);
  });
});
