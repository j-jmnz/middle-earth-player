import { describe, expect, it } from "vitest";

import { listRetry, nameRow } from "./name-row";
import { wordsNow } from "../../../ui/words";

describe("the display name row of Settings", () => {
  it("is a danger line with Try again in place of Change while the name did not load", () => {
    expect(nameRow(null, true)).toEqual({ text: wordsNow().onBlNameNotLoaded, danger: true, action: "retry" });
  });
  it("shows the name with Change once it loaded", () => {
    expect(nameRow("Ann", false)).toEqual({ text: "Ann", danger: false, action: "change" });
  });
  it("shows Change for an account with no name yet", () => {
    expect(nameRow(null, false)).toEqual({ text: wordsNow().onBlNoNameYet, danger: false, action: "change" });
  });
});

describe("the retry under Blocked players", () => {
  it("is for a list or a setting that did not load, not for the name", () => {
    expect(listRetry({ blocks: false, remind: false })).toBe(false);
    expect(listRetry({ blocks: true, remind: false })).toBe(true);
    expect(listRetry({ blocks: false, remind: true })).toBe(true);
  });
});
