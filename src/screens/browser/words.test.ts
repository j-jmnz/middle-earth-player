// The words of the browser screens and the backup line (words.ts).
import { describe, expect, it } from "vitest";

import { backupLine, browserName, inAppSteps, inAppTitle, INSTALL_STEPS, NO_BACKUP } from "./words";

describe("backupLine", () => {
  it("says no backup before the first, and the time after", () => {
    expect(backupLine(null, () => "never read")).toBe(NO_BACKUP);
    expect(backupLine(5, (at) => `at ${at}`)).toBe("Last backup: at 5");
  });
});

describe("the in-app screen", () => {
  it("names Safari on iOS and Chrome on Android", () => {
    expect(inAppTitle("ios")).toBe("Open in Safari");
    expect(inAppTitle("android")).toBe("Open in Chrome");
    expect(inAppTitle("other")).toBe("Open in your browser");
    expect(browserName("ios")).toBe("Safari");
  });

  it("ends with the address, since an app's menu may have no such button", () => {
    for (const system of ["ios", "android", "other"] as const) expect(inAppSteps(system).at(-1)).toMatch(/copy the address/);
  });
});

describe("the install steps", () => {
  it("name the Share button and Add to Home Screen", () => {
    expect(INSTALL_STEPS.join(" ")).toMatch(/Share/);
    expect(INSTALL_STEPS.join(" ")).toMatch(/Add to Home Screen/);
  });
});
