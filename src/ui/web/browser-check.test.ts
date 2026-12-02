// Which browsers the web app opens in, sends to their own browser, or cannot run in (browser-check.ts). The user agents are the ones the browsers send.
import { describe, expect, it } from "vitest";

import { inAppName, judge, lacking, needsAndroidNotice, needsHomeScreenSteps, type BrowserFacts } from "./browser-check.ts";

const CAPABLE = { isolated: true, sharedMemory: true, workers: true, wasm: true, storage: true, standalone: false, platform: "", touchPoints: 0 };
const facts = (userAgent: string, over: Partial<BrowserFacts> = {}): BrowserFacts => ({ ...CAPABLE, userAgent, ...over });

const IPHONE_SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const IPHONE_HOME_SCREEN = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
const IPAD_SAFARI = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15";
const IPHONE_CHROME = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.153 Mobile/15E148 Safari/604.1";
const ANDROID_CHROME = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";
const SAMSUNG_ANDROID = "Mozilla/5.0 (Linux; Android 14; SAMSUNG SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36";
// An Android tablet that asks for the desktop site: no "Android" anywhere (developer.chrome.com/blog/desktop-mode), and navigator.platform is "Linux x86_64" on Android Chrome too.
const ANDROID_TABLET_DESKTOP_SITE = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const CHROMEOS = "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const DESKTOP_CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const DESKTOP_EDGE = `${DESKTOP_CHROME} Edg/126.0.0.0`;
const DESKTOP_FIREFOX = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:127.0) Gecko/20100101 Firefox/127.0";
const INSTAGRAM_IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 330.0.0.20.118 (iPhone14,5; iOS 17_5; en_US; en; scale=3.00; 1170x2532; 570386346)";
const FACEBOOK_ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP2A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/460.0.0.0.0;]";
const DISCORD_ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36 Discord/226.0";
const UNKNOWN_WEBVIEW = "Mozilla/5.0 (Linux; Android 13; SM-S918B Build/TP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.0.0 Mobile Safari/537.36";

describe("judge: a browser that can run the app opens it", () => {
  it.each([
    ["Safari on an iPhone", IPHONE_SAFARI, "safari", "ios"],
    ["Chrome on an iPhone", IPHONE_CHROME, "chrome", "ios"],
    ["Chrome on Android", ANDROID_CHROME, "chrome", "android"],
    ["Chrome on a computer", DESKTOP_CHROME, "chrome", "other"],
    ["Edge on a computer", DESKTOP_EDGE, "edge", "other"],
    ["Firefox on a computer", DESKTOP_FIREFOX, "firefox", "other"],
  ])("%s", (_name, agent, browser, system) => {
    expect(judge(facts(agent))).toEqual({ kind: "run", browser, system, standalone: false });
  });

  it("knows an iPad that asks for the desktop site by its touch screen", () => {
    expect(judge(facts(IPAD_SAFARI, { platform: "MacIntel", touchPoints: 5 }))).toMatchObject({ kind: "run", browser: "safari", system: "ios" });
    expect(judge(facts(IPAD_SAFARI, { platform: "MacIntel", touchPoints: 0 }))).toMatchObject({ kind: "run", system: "other" });
  });

  it("opens a browser it cannot place", () => {
    expect(judge(facts("SomeBrowser/1.0"))).toEqual({ kind: "run", browser: "other", system: "other", standalone: false });
    expect(judge(facts(""))).toMatchObject({ kind: "run" });
  });

  it("opens the Home Screen app, which has no Safari mark in its user agent", () => {
    expect(judge(facts(IPHONE_HOME_SCREEN, { standalone: true }))).toEqual({ kind: "run", browser: "other", system: "ios", standalone: true });
  });

  it("opens the Home Screen app even when a mark of another app is in its user agent", () => {
    expect(judge(facts(INSTAGRAM_IOS, { standalone: true }))).toMatchObject({ kind: "run" });
  });
});

describe("judge: a browser inside another app", () => {
  it.each([
    ["Instagram on iOS", INSTAGRAM_IOS, "Instagram", "ios"],
    ["Facebook on Android", FACEBOOK_ANDROID, "Facebook", "android"],
    ["Discord on Android", DISCORD_ANDROID, "Discord", "android"],
    ["a WebView with no name", UNKNOWN_WEBVIEW, "another app", "android"],
  ])("%s is sent to the browser, though it could run the app", (_name, agent, app, system) => {
    expect(judge(facts(agent))).toEqual({ kind: "in-app", app, system });
  });

  it.each([
    ["Messenger", "Mozilla/5.0 (iPhone) Mobile/15E148 [FBAN/MessengerForiOS;FBAV/450.0;FBBV/1]"],
    ["TikTok", "Mozilla/5.0 (Linux; Android 13) Chrome/120 Mobile Safari/537.36 musical_ly_2023 BytedanceWebview/d8a21c6"],
    ["LINE", "Mozilla/5.0 (iPhone) Mobile/15E148 Safari Line/13.9.0"],
    ["X", "Mozilla/5.0 (iPhone) Mobile/15E148 Twitter for iPhone"],
    ["Snapchat", "Mozilla/5.0 (iPhone) Mobile/15E148 Snapchat/12.80.0.40"],
    ["Google", "Mozilla/5.0 (iPhone) Mobile/15E148 Safari/604.1 GSA/320.0.640182"],
  ])("names %s", (app, agent) => {
    expect(inAppName(facts(agent))).toBe(app);
  });

  it("does not take a name that is part of another word for an app", () => {
    expect(inAppName(facts("Mozilla/5.0 Inline/1.0 Chrome/126.0.0.0 Safari/537.36"))).toBeNull();
    expect(inAppName(facts(DESKTOP_CHROME))).toBeNull();
    expect(inAppName(facts(IPHONE_SAFARI))).toBeNull();
  });

  it("says the in-app browser first when it also lacks what the app needs", () => {
    expect(judge(facts(INSTAGRAM_IOS, { isolated: false, storage: false }))).toMatchObject({ kind: "in-app" });
  });
});

describe("judge: a browser that cannot run the app", () => {
  it.each([
    ["isolation", { isolated: false }, "cross-origin isolation"],
    ["shared memory", { sharedMemory: false }, "shared memory"],
    ["workers", { workers: false }, "workers"],
    ["WebAssembly", { wasm: false }, "WebAssembly"],
    ["storage", { storage: false }, "private file storage"],
  ])("lacks %s", (_name, over, named) => {
    expect(judge(facts(IPHONE_SAFARI, over))).toEqual({ kind: "cannot-run", lacks: [named], system: "ios" });
  });

  it("names everything it lacks", () => {
    expect(lacking(facts(DESKTOP_FIREFOX, { isolated: false, storage: false }))).toEqual(["cross-origin isolation", "private file storage"]);
  });
});

describe("needsHomeScreenSteps", () => {
  it("is the iPhone and the iPad in a tab, in any browser", () => {
    expect(needsHomeScreenSteps(judge(facts(IPHONE_SAFARI)))).toBe(true);
    expect(needsHomeScreenSteps(judge(facts(IPHONE_CHROME)))).toBe(true);
    expect(needsHomeScreenSteps(judge(facts(IPAD_SAFARI, { platform: "MacIntel", touchPoints: 5 })))).toBe(true);
  });

  it("is not the Home Screen app, another system, or a page that does not run the app", () => {
    expect(needsHomeScreenSteps(judge(facts(IPHONE_HOME_SCREEN, { standalone: true })))).toBe(false);
    expect(needsHomeScreenSteps(judge(facts(ANDROID_CHROME)))).toBe(false);
    expect(needsHomeScreenSteps(judge(facts(DESKTOP_FIREFOX)))).toBe(false);
    expect(needsHomeScreenSteps(judge(facts(IPHONE_SAFARI, { isolated: false })))).toBe(false);
  });
});

describe("needsAndroidNotice", () => {
  it("is every browser that runs the app on Android, in a tab or installed", () => {
    expect(needsAndroidNotice(judge(facts(ANDROID_CHROME)))).toBe(true);
    expect(needsAndroidNotice(judge(facts(ANDROID_CHROME, { standalone: true })))).toBe(true);
    expect(needsAndroidNotice(judge(facts(`${ANDROID_CHROME} Edg/126.0.0.0`)))).toBe(true);
  });

  it("names Chrome only for Chrome: Samsung Internet carries Chrome's mark and its own", () => {
    expect(judge(facts(ANDROID_CHROME))).toMatchObject({ browser: "chrome" });
    expect(judge(facts(SAMSUNG_ANDROID))).toMatchObject({ browser: "samsung", system: "android" });
    expect(judge(facts(`${ANDROID_CHROME} Vivaldi/6.8`))).toMatchObject({ browser: "other" });
    expect(needsAndroidNotice(judge(facts(SAMSUNG_ANDROID)))).toBe(true);
  });

  // No signal separates the tablet from a Linux laptop with a touch screen, so the rule stays "a browser that says it is on Android".
  it("does not find a tablet that asks for the desktop site, and does not take a Linux touch screen, ChromeOS or a computer for Android", () => {
    const touch = { platform: "Linux x86_64", touchPoints: 5 };
    expect(needsAndroidNotice(judge(facts(ANDROID_TABLET_DESKTOP_SITE, touch)))).toBe(false);
    expect(needsAndroidNotice(judge(facts(CHROMEOS, touch)))).toBe(false);
    expect(needsAndroidNotice(judge(facts(DESKTOP_CHROME, { platform: "Win32", touchPoints: 10 })))).toBe(false);
  });

  it("is not another system, an app's own browser, or a page that does not run the app", () => {
    expect(needsAndroidNotice(judge(facts(IPHONE_SAFARI)))).toBe(false);
    expect(needsAndroidNotice(judge(facts(DESKTOP_CHROME)))).toBe(false);
    expect(needsAndroidNotice(judge(facts(DISCORD_ANDROID)))).toBe(false);
    expect(needsAndroidNotice(judge(facts(UNKNOWN_WEBVIEW)))).toBe(false);
    expect(needsAndroidNotice(judge(facts(ANDROID_CHROME, { isolated: false })))).toBe(false);
  });
});
