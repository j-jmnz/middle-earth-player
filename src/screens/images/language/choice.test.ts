// One row of the Card pictures list (choice.ts): what it says in each state, and when a tap downloads.
import { describe, expect, it } from "vitest";

import { TABLES } from "../../../ui/words";
import type { RowCount } from "../storage/rows";
import { languageLine, languageState, tapDownloads, type RunPart } from "./choice";

const MB = 1024 * 1024;
const w = TABLES.en;
const count = (held: number, sizes = true): RowCount => ({ id: "language:it", held, total: 10, heldBytes: sizes ? held * 6 * MB : 0, totalBytes: sizes ? 60 * MB : 0, wanted: 10 - held });
const still: RunPart = { running: false, paused: false };

describe("a language's row", () => {
  it.each([
    ["nothing here", count(0), still, "Tap to download · 60 MB", true],
    ["nothing here, no sizes", count(0, false), still, "Tap to download", true],
    ["a run just started", count(0), { running: true, paused: false }, "Downloading 0%", false],
    ["a run under way", count(2), { running: true, paused: false }, "Downloading 20%", false],
    ["paused before a picture", count(0), { running: false, paused: true }, "Paused · 60 MB", false],
    ["paused part way", count(2), { running: false, paused: true }, "Paused · 12 of 60 MB", false],
    ["ended with some passed over", count(9), still, "Partly downloaded · 54 of 60 MB", false],
    ["all here", count(10), still, "On this device · 60 MB", false],
  ] as const)("%s", (_name, row, run, line, downloads) => {
    const state = languageState(row, run);
    expect(languageLine(row, state, false, w).replaceAll("\u00a0", " ")).toBe(line);
    expect(tapDownloads(state)).toBe(downloads);
  });

  it("says a run that passed over pictures the server lacks is here, with some cards in English", () => {
    expect(languageLine(count(9), "partly", true, w)).toBe("On this device · some cards in English");
    expect(languageLine(count(10), "ready", true, w)).toBe("On this device · 60\u00a0MB");
  });
});
