// The words of the browser screens and the backup line (words.ts).
import { describe, expect, it } from "vitest";

import { ROOT } from "../../../scripts/checks/tracked.ts";
import { catalogue } from "../../../scripts/words/build.ts";
import { TABLES } from "../../ui/words";
import * as words from "./words";
import { androidDownloading, androidRowDetail, installRowTitle, backupLine, browserName, cannotRunSentence, inAppSteps, inAppTitle, installRowSteps, installSteps, installWarning } from "./words";

const en = TABLES.en;
const INSTALL_STEPS = installSteps(en);
const ANDROID_SENTENCE = en.androidSentence;
const ANDROID_FILE = en.androidFile;
const ANDROID_NO_GAMES = en.androidNoGames;
const INSTALL_CONTINUE = en.installContinue;
const INSTALL_ROW_TITLE = en.installRowTitle;
const ANDROID_ROW_DETAIL = androidRowDetail(en);
const CANNOT_RUN_SENTENCE = en.cannotRunSentence;
const PRIVATE_WINDOW_SENTENCE = en.cannotRunPrivate;
const UPDATE_IOS_SENTENCE = en.cannotRunUpdateIos;

describe("backupLine", () => {
  it("says no backup before the first, and the time after", () => {
    expect(backupLine(null, () => "never read")).toBe("No backup yet");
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
    expect(INSTALL_STEPS[0]).toMatch(/toolbar or under the ••• menu/);
  });

  it("name Safari, or this browser in any other browser on iOS", () => {
    expect(installWarning(true)).toMatch(/^Safari deletes the games/);
    expect(installWarning(true)).toMatch(/The Home Screen app won't have them\.$/);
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
  it("says the app plays faster, how it comes, that it does not have the games played here, and how to continue them", () => {
    expect(ANDROID_SENTENCE).toBe("The Android app plays faster and feels better than the web app.");
    expect(ANDROID_FILE).toBe("It's a file download, not the Play Store, so Android asks you to allow the install.");
    expect(ANDROID_NO_GAMES).toBe("Games you play here don't carry over to the Android app.");
    expect(INSTALL_CONTINUE).toBe("To bring them over, use Back up in Settings, Saves here, then Restore in the app.");
  });

  it("builds the Settings row from the sheet's sentences", () => {
    expect(ANDROID_ROW_DETAIL).toBe(`${ANDROID_SENTENCE} ${ANDROID_FILE} ${ANDROID_NO_GAMES}`);
  });

  it("has no claim about what the page cannot know", () => {
    for (const line of [ANDROID_SENTENCE, ANDROID_NO_GAMES, ANDROID_ROW_DETAIL]) expect(line).not.toMatch(/installed|already|tap|click/i);
  });

  it("says the file is downloading, and names Chrome only when the browser is Chrome", () => {
    expect(androidDownloading(true)).toBe("The file is downloading. Open it, then let Chrome install it.");
    expect(androidDownloading(false)).toBe("The file is downloading. Open it, then allow the install.");
    expect(androidDownloading(false)).not.toMatch(/Chrome/);
  });

  it("names the web app on the install row on Android, and keeps the words elsewhere", () => {
    expect(installRowTitle(true)).toBe("Add the web app to the Home screen");
    expect(installRowTitle(false)).toBe(INSTALL_ROW_TITLE);
  });
});

describe("the words a player reads", () => {
  it("never say move for a game (user instruction, 2026-12-02)", () => {
    const lines: string[] = ["sheets", "browser"].flatMap((area) => catalogue(ROOT, "en", area).filter((entry) => entry.values === null && !entry.message.includes("{")).map((entry) => entry.message));
    lines.push(words.installWarning(true), words.installWarning(false), words.installRowSteps(true), words.installRowSteps(false), words.androidDownloading(true), words.androidDownloading(false), words.installRowTitle(true), words.installRowTitle(false));
    for (const system of ["ios", "android", "other"] as const) lines.push(words.inAppTitle(system), ...words.inAppSteps(system));
    expect(lines.length).toBeGreaterThan(20);
    for (const line of lines) expect(line, line).not.toMatch(/move/i);
  });
});
