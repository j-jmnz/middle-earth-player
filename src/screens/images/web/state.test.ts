import { describe, expect, it } from "vitest";

import { DEFAULT_PICTURE_PREFS, parsePicturePrefs, withEntry, withoutEntry, withScenarios } from "./state";

describe("the picture settings", () => {
  it("defaults an absent or malformed row", () => {
    expect(parsePicturePrefs(null)).toEqual(DEFAULT_PICTURE_PREFS);
    expect(parsePicturePrefs({ mode: "nope", asked: "yes", entries: 4 })).toEqual(DEFAULT_PICTURE_PREFS);
  });

  it("reads the mode, the answer and the kept groups, and drops a malformed group", () => {
    const read = parsePicturePrefs({
      mode: "ask",
      asked: true,
      entries: [{ id: "campaign:x", on: false, scenarios: ["s1"] }, { id: "deck:d", codes: ["c1", "c2"] }, { id: "other:z" }, { id: "deck:e", codes: [1] }, 5],
    });
    expect(read).toEqual({ mode: "ask", which: "official", asked: true, entries: [{ id: "campaign:x", on: false, scenarios: ["s1"] }, { id: "deck:d", on: true, codes: ["c1", "c2"] }, { id: "deck:e", on: true }] });
  });

  it("reads Which pictures, and an old row or a word it does not know says Official", () => {
    expect(parsePicturePrefs({ mode: "play", asked: true, entries: [] }).which).toBe("official");
    expect(parsePicturePrefs({ which: "both" }).which).toBe("both");
    expect(parsePicturePrefs({ which: "fan-made" }).which).toBe("fan-made");
    expect(parsePicturePrefs({ which: "all" }).which).toBe("official");
    expect(parsePicturePrefs({ which: 3 }).which).toBe("official");
  });

  it("reads the music's and the booklets' groups, and no other bare id", () => {
    const read = parsePicturePrefs({ entries: [{ id: "music", on: false }, { id: "booklets" }, { id: "musical" }, { id: "campaign:" }] });
    expect(read.entries).toEqual([{ id: "music", on: false }, { id: "booklets", on: true }]);
  });

  it("adds, replaces and removes a group by id", () => {
    const one = withEntry([], { id: "deck:a", on: true, codes: ["1"] });
    const two = withEntry(one, { id: "deck:a", on: false, codes: ["1", "2"] });
    expect(two).toEqual([{ id: "deck:a", on: false, codes: ["1", "2"] }]);
    expect(withoutEntry(two, "deck:a")).toEqual([]);
  });

  it("adds queued scenarios to a campaign's partial entry and leaves a whole campaign whole", () => {
    const partial = withScenarios([], "c", ["s1"]);
    expect(withScenarios(partial, "c", ["s2", "s1"])).toEqual([{ id: "campaign:c", on: true, scenarios: ["s1", "s2"] }]);
    const whole = [{ id: "campaign:c", on: true }];
    expect(withScenarios(whole, "c", ["s1"])).toEqual(whole);
  });
});
