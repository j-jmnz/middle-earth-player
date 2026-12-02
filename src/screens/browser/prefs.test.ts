// The web app's own settings row (prefs.ts): defaults for a missing or malformed value, and the time of the last backup.
import { describe, expect, it } from "vitest";

import { DEFAULT_WEB_PREFS, parseWebPrefs, webPrefsStore } from "./prefs";

describe("parseWebPrefs", () => {
  it("defaults a missing row", () => {
    expect(parseWebPrefs(null)).toEqual(DEFAULT_WEB_PREFS);
    expect(parseWebPrefs("text")).toEqual(DEFAULT_WEB_PREFS);
  });

  it("reads what was stored", () => {
    expect(parseWebPrefs({ installNotNow: true, androidNotNow: true, backedUpAt: 1_765_000_000_000 })).toEqual({ installNotNow: true, androidNotNow: true, backedUpAt: 1_765_000_000_000 });
  });

  it("refuses a time that is not a time", () => {
    for (const bad of ["yesterday", 0, -5, Number.NaN, null]) expect(parseWebPrefs({ backedUpAt: bad }).backedUpAt).toBeNull();
  });

  it("takes only a true as an answer to the steps", () => {
    expect(parseWebPrefs({ installNotNow: "yes" }).installNotNow).toBe(false);
    expect(parseWebPrefs({ androidNotNow: 1 }).androidNotNow).toBe(false);
  });
});

describe("webPrefsStore", () => {
  it("changes one key and keeps the other", () => {
    webPrefsStore.getState().hydrate({ installNotNow: false, androidNotNow: false, backedUpAt: 5 });
    webPrefsStore.getState().update({ installNotNow: true });
    expect(webPrefsStore.getState().prefs).toEqual({ installNotNow: true, androidNotNow: false, backedUpAt: 5 });
  });
});
