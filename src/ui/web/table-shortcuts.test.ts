// The table's keys on the web and the desktop (table-shortcuts.ts): what each key does, and what the Keyboard shortcuts setting turns off.
import { describe, expect, it } from "vitest";

import { buttonKey, SHORTCUTS, tableKey } from "./table-shortcuts.ts";
import { DEFAULT_KEY_PREFS, parseKeyPrefs } from "./key-prefs.ts";

const key = (k: string, extra: Record<string, boolean> = {}) => ({ key: k, ...extra });

describe("tableKey", () => {
  it("maps Space to the primary, 1 to 9 to the other answers and ? to the list", () => {
    expect(tableKey(key(" "), true)).toEqual({ kind: "primary" });
    expect(tableKey(key("1"), true)).toEqual({ kind: "button", index: 0 });
    expect(tableKey(key("9"), true)).toEqual({ kind: "button", index: 8 });
    expect(tableKey(key("?", { shiftKey: true }), true)).toEqual({ kind: "help" });
  });

  it("keeps the phone's Escape and Undo", () => {
    expect(tableKey(key("Escape"), true)).toEqual({ kind: "escape" });
    expect(tableKey(key("z"), true)).toEqual({ kind: "undo" });
    expect(tableKey(key("z", { metaKey: true }), true)).toEqual({ kind: "undo" });
  });

  it("maps nothing for a held key, a chord, Shift with Space or a number, 0 and Enter", () => {
    expect(tableKey(key(" ", { repeat: true }), true)).toBeNull();
    expect(tableKey(key(" ", { ctrlKey: true }), true)).toBeNull();
    expect(tableKey(key(" ", { shiftKey: true }), true)).toBeNull();
    expect(tableKey(key("1", { altKey: true }), true)).toBeNull();
    expect(tableKey(key("0"), true)).toBeNull();
    expect(tableKey(key("Enter"), true)).toBeNull();
  });

  it("turns every single character key off with the setting, and keeps Escape and Ctrl+Z", () => {
    for (const k of [" ", "1", "?", "z"]) expect(tableKey(key(k), false)).toBeNull();
    expect(tableKey(key("Escape"), false)).toEqual({ kind: "escape" });
    expect(tableKey(key("z", { ctrlKey: true }), false)).toEqual({ kind: "undo" });
  });
});

describe("the list", () => {
  it("names a key for the first nine answers only", () => {
    expect(buttonKey(0)).toBe("1");
    expect(buttonKey(8)).toBe("9");
    expect(buttonKey(9)).toBeNull();
  });

  it("marks as single the keys the setting turns off, and they are the ones tableKey drops", () => {
    expect(SHORTCUTS.filter((row) => row.single).map((row) => row.keys)).toEqual(["Space", "1 to 9", "Z", "?"]);
  });
});

describe("parseKeyPrefs", () => {
  it("defaults a missing row or a key that is not a boolean, and keeps a stored one", () => {
    expect(parseKeyPrefs(null)).toEqual(DEFAULT_KEY_PREFS);
    expect(parseKeyPrefs({ shortcuts: "no", hints: false })).toEqual({ shortcuts: true, hints: false });
    expect(parseKeyPrefs({ shortcuts: false })).toEqual({ shortcuts: false, hints: true });
  });
});
