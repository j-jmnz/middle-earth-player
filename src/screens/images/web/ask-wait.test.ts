// When the pictures question shows (ask-wait.ts).
import { describe, expect, it } from "vitest";

import { picturesAskShows, type AskFacts } from "./ask-wait";

const READY: AskFacts = { loaded: true, asked: false, inTab: false, androidPending: false, onTable: false, listDone: true };

describe("picturesAskShows", () => {
  it("shows once the settings are read and nothing else is waiting", () => {
    expect(picturesAskShows(READY)).toBe(true);
  });

  it("waits for the settings, an earlier answer and the table", () => {
    expect(picturesAskShows({ ...READY, loaded: false })).toBe(false);
    expect(picturesAskShows({ ...READY, asked: true })).toBe(false);
    expect(picturesAskShows({ ...READY, onTable: true })).toBe(false);
  });

  it("waits for the list of files to be read or to fail, so the sheet does not grow after it opens", () => {
    expect(picturesAskShows({ ...READY, listDone: false })).toBe(false);
    // A failed list still counts as done: the sheet shows, without the Which pictures block.
    expect(picturesAskShows(READY)).toBe(true);
  });

  it("waits for the install steps and for the Android notice", () => {
    expect(picturesAskShows({ ...READY, inTab: true })).toBe(false);
    expect(picturesAskShows({ ...READY, androidPending: true })).toBe(false);
  });
});
