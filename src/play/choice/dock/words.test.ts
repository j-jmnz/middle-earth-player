import { describe, expect, it } from "vitest";

import type { WindowSheet } from "../sheet-types.ts";
import { notedHeader } from "./words.ts";

describe("the note beside the dock's title", () => {
  const howTo = "Tap a glowing card to use it.";
  const window = { kind: "window", note: `Eowyn can still ready. ${howTo} The deck is open.`, howTo, readerNote: "Cards say Can use its Action." } as unknown as WindowSheet;
  const header = { title: "Action window", note: window.note };

  it("leaves out only the sentence that says how to answer while Beginner hints is off", () => {
    expect(notedHeader(header, window, { readerMode: false, howTo: true })).toBe(header);
    expect(notedHeader(header, window, { readerMode: false, howTo: false }).note).toBe("Eowyn can still ready. The deck is open.");
    expect(notedHeader({ title: "", note: howTo }, window, { readerMode: false, howTo: false }).note).toBeNull();
  });

  it("gives a screen reader its own sentence, hints on or off", () => {
    expect(notedHeader(header, window, { readerMode: true, howTo: true }).note).toBe("Cards say Can use its Action.");
  });
});
