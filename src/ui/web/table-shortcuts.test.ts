// The table's keys on the web and the desktop (table-shortcuts.ts): what each key does, and what the Keyboard shortcuts setting turns off.
import { describe, expect, it } from "vitest";

import { bareAlt, buttonKey, shortcutRows, tableKey } from "./table-shortcuts.ts";
import { DEFAULT_KEY_PREFS, parseKeyPrefs } from "./key-prefs.ts";

const key = (k: string, extra: Record<string, boolean> = {}) => ({ key: k, ...extra });

describe("tableKey", () => {
  it("maps Space to the primary, 1 to 9 to the other answers and ? to the list", () => {
    expect(tableKey(key(" "), true)).toEqual({ kind: "primary" });
    expect(tableKey(key("1"), true)).toEqual({ kind: "button", index: 0 });
    expect(tableKey(key("9"), true)).toEqual({ kind: "button", index: 8 });
    expect(tableKey(key("?", { shiftKey: true }), true)).toEqual({ kind: "help" });
  });

  it("maps S to the Pauses panel, not held, with no chord, and not with the shortcuts off", () => {
    expect(tableKey(key("s"), true)).toEqual({ kind: "stops" });
    expect(tableKey(key("S"), true)).toEqual({ kind: "stops" });
    expect(tableKey(key("s", { repeat: true }), true)).toBeNull();
    expect(tableKey(key("s", { ctrlKey: true }), true)).toBeNull();
    expect(tableKey(key("s", { metaKey: true }), true)).toBeNull();
    expect(tableKey(key("s", { shiftKey: true }), true)).toBeNull();
    expect(tableKey(key("s"), false)).toBeNull();
    expect(tableKey(key("l"), true)).toEqual({ kind: "log" });
    expect(tableKey(key("L"), true)).toEqual({ kind: "log" });
    expect(tableKey(key("l", { repeat: true }), true)).toBeNull();
    expect(tableKey(key("l", { ctrlKey: true }), true)).toBeNull();
    expect(tableKey(key("l", { shiftKey: true }), true)).toBeNull();
    expect(tableKey(key("l"), false)).toBeNull();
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

describe("the hand's keys", () => {
  it("raises the hand and moves along it on Left and Right, held or not", () => {
    expect(tableKey(key("ArrowLeft"), true)).toEqual({ kind: "hand", act: "prev" });
    expect(tableKey(key("ArrowRight", { repeat: true }), true)).toEqual({ kind: "hand", act: "next" });
  });

  it("moves the lifted card itself with Shift, and leaves the key to the page with none lifted", () => {
    expect(tableKey(key("ArrowLeft", { shiftKey: true }), true, false, false, true)).toEqual({ kind: "hand", act: "moveLeft" });
    expect(tableKey(key("ArrowRight", { shiftKey: true, repeat: true }), true, true, false, true)).toEqual({ kind: "hand", act: "moveRight" });
    expect(tableKey(key("ArrowRight", { shiftKey: true }), true)).toBeNull();
    expect(tableKey(key("ArrowRight", { shiftKey: true, ctrlKey: true }), true, true, false, true)).toBeNull();
    expect(tableKey(key("ArrowRight", { shiftKey: true }), false, true, false, true)).toBeNull();
  });

  it("plays, shows and lowers only while a key holds the hand open", () => {
    expect(tableKey(key("Enter"), true, true)).toEqual({ kind: "hand", act: "play" });
    expect(tableKey(key("ArrowUp"), true, true)).toEqual({ kind: "hand", act: "look" });
    expect(tableKey(key("ArrowDown"), true, true)).toEqual({ kind: "hand", act: "close" });
    expect(tableKey(key("Escape"), true, true)).toEqual({ kind: "hand", act: "close" });
    expect(tableKey(key("Enter"), true, false)).toBeNull();
    expect(tableKey(key("Escape"), true, false)).toEqual({ kind: "escape" });
  });

  it("shows the lifted card on Up for a hand the pointer opened, and leaves Enter, Down and Escape to the page", () => {
    expect(tableKey(key("ArrowUp"), true, false, false, true)).toEqual({ kind: "hand", act: "look" });
    expect(tableKey(key("ArrowUp", { repeat: true }), true, false, false, true)).toBeNull();
    expect(tableKey(key("Enter"), true, false, false, true)).toBeNull();
    expect(tableKey(key("Escape"), true, false, false, true)).toEqual({ kind: "escape" });
    expect(tableKey(key("ArrowDown"), true, false, false, true)).toEqual({ kind: "unlook" });
  });

  it("maps Up and Down to the preview's close with no hand open, never held and never with the shortcuts off", () => {
    expect(tableKey(key("ArrowUp"), true)).toEqual({ kind: "unlook" });
    expect(tableKey(key("ArrowDown"), true)).toEqual({ kind: "unlook" });
    expect(tableKey(key("ArrowDown", { repeat: true }), true)).toBeNull();
    expect(tableKey(key("ArrowDown"), false)).toBeNull();
    expect(tableKey(key("ArrowDown", { shiftKey: true }), true)).toBeNull();
  });

  it("plays nothing on a held Enter, a chord, or with the shortcuts off", () => {
    expect(tableKey(key("Enter", { repeat: true }), true, true)).toBeNull();
    expect(tableKey(key("ArrowLeft", { shiftKey: true }), true)).toBeNull();
    expect(tableKey(key("ArrowLeft"), false)).toBeNull();
    expect(tableKey(key("Escape"), false, true)).toEqual({ kind: "escape" });
  });
});

describe("Enter's confirm", () => {
  it("makes Enter the confirm only after the hand's Enter opened a sheet, once the hand is down, never held", () => {
    expect(tableKey(key("Enter"), true, false, true)).toEqual({ kind: "confirm" });
    expect(tableKey(key("Enter"), true, false, false)).toBeNull();
    expect(tableKey(key("Enter"), true, true, true)).toEqual({ kind: "hand", act: "play" });
    expect(tableKey(key("Enter", { repeat: true }), true, false, true)).toBeNull();
    expect(tableKey(key("Enter"), false, false, true)).toBeNull();
  });
});

describe("the list", () => {
  it("names a key for the first nine answers only", () => {
    expect(buttonKey(0)).toBe("1");
    expect(buttonKey(8)).toBe("9");
    expect(buttonKey(9)).toBeNull();
  });

  it("marks every key but Escape and Ctrl+Z as one the setting turns off", () => {
    expect(shortcutRows(false).filter((row) => !row.switchable).map((row) => row.keys)).toEqual(["Ctrl+Z or Cmd+Z", "Escape"]);
  });

  it("says Undo once: Z and the chord together while the setting is on, the chord alone while it is off", () => {
    const undo = (on: boolean) => shortcutRows(on).filter((row) => row.does === "Undoes the last move.").map((row) => row.keys);
    expect(undo(true)).toEqual(["Z, Ctrl+Z or Cmd+Z"]);
    expect(undo(false)).toEqual(["Ctrl+Z or Cmd+Z"]);
  });
});

describe("parseKeyPrefs", () => {
  it("defaults a missing row or a key that is not a boolean, and keeps a stored one", () => {
    expect(parseKeyPrefs(null)).toEqual(DEFAULT_KEY_PREFS);
    expect(parseKeyPrefs({ shortcuts: "no", hints: false })).toEqual({ shortcuts: true, hints: false, stopsAsked: false, fit: true, pad: true, padSwap: false });
    expect(parseKeyPrefs({ shortcuts: false })).toEqual({ shortcuts: false, hints: true, stopsAsked: false, fit: true, pad: true, padSwap: false });
    expect(parseKeyPrefs({ stopsAsked: true }).stopsAsked).toBe(true);
    expect(parseKeyPrefs({ stopsAsked: 1 }).stopsAsked).toBe(false);
  });
});

describe("the Alt look", () => {
  it("is Alt alone: no Ctrl, Cmd or Shift beside it, and no other key", () => {
    expect(bareAlt(key("Alt", { altKey: true }))).toBe(true);
    expect(bareAlt(key("Alt"))).toBe(true);
    for (const extra of ["ctrlKey", "metaKey", "shiftKey"]) expect(bareAlt(key("Alt", { [extra]: true }))).toBe(false);
    expect(bareAlt(key("AltGraph"))).toBe(false);
    expect(bareAlt(key("a", { altKey: true }))).toBe(false);
  });

  it("maps no table key for Alt, and is a row of the list the setting turns off", () => {
    expect(tableKey(key("Alt", { altKey: true }), true)).toBeNull();
    expect(shortcutRows(true).find((row) => row.keys.startsWith("Hold Alt"))).toMatchObject({ keys: "Hold Alt (Option on a Mac)", switchable: true });
  });
});
