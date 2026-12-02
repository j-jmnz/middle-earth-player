// The words of the browser screens and the backup line (words.ts).
import { describe, expect, it } from "vitest";

import { ANDROID_ROW_DETAIL, ANDROID_SENTENCE, ANDROID_WARNING, INSTALL_MOVE, backupLine, browserName, cannotRunSentence, CANNOT_RUN_SENTENCE, inAppSteps, inAppTitle, installRowSteps, INSTALL_STEPS, installWarning, NO_BACKUP, PRIVATE_WINDOW_SENTENCE, UPDATE_IOS_SENTENCE } from "./words";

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

  it("say Share is in the bar or under the ••• menu", () => {
    expect(INSTALL_STEPS[0]).toMatch(/bar of the page, or under the ••• menu/);
  });

  it("name Safari, or this browser in any other browser on iOS", () => {
    expect(installWarning(true)).toMatch(/^Safari deletes the games/);
    expect(installWarning(false)).toMatch(/^This browser deletes the games/);
    expect(installRowSteps(true)).toContain("the Share button of Safari");
    expect(installRowSteps(false)).toContain("the Share button of this browser");
    expect(installRowSteps(false)).not.toMatch(/Safari/);
  });
});

describe("the cannot-run sentence", () => {
  it("asks for a normal window when only the storage probe failed", () => {
    expect(cannotRunSentence(["private file storage"], "ios")).toBe(PRIVATE_WINDOW_SENTENCE);
    expect(cannotRunSentence(["private file storage"], "other")).toBe(PRIVATE_WINDOW_SENTENCE);
  });

  it("asks for an update on iOS when anything else is missing", () => {
    expect(cannotRunSentence(["WebAssembly"], "ios")).toBe(UPDATE_IOS_SENTENCE);
    expect(cannotRunSentence(["private file storage", "workers"], "ios")).toBe(UPDATE_IOS_SENTENCE);
  });

  it("sends the others to Safari or Chrome", () => {
    expect(cannotRunSentence(["cross-origin isolation"], "android")).toBe(CANNOT_RUN_SENTENCE);
    expect(cannotRunSentence(["workers"], "other")).toBe(CANNOT_RUN_SENTENCE);
  });
});

describe("the Android notice", () => {
  it("says the app plays faster, that games do not move by themselves, and how to move them", () => {
    expect(ANDROID_SENTENCE).toMatch(/plays faster and feels better than the web app/);
    expect(ANDROID_WARNING).toMatch(/do not move to it by themselves/);
    expect(INSTALL_MOVE).toMatch(/Back up saves in Settings here, then Restore in the app/);
  });

  it("has no claim about what the page cannot know", () => {
    for (const line of [ANDROID_SENTENCE, ANDROID_WARNING, ANDROID_ROW_DETAIL]) expect(line).not.toMatch(/installed|already|tap|click/i);
  });
});
