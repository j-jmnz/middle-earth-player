import { describe, expect, it } from "vitest";

import { dialHint, dialTap } from "./dials.ts";

describe("dialTap", () => {
  it("opens the panel when a dial holds lists, even when it names a card, else the card, else the pile", () => {
    expect(dialTap({ lists: [{ heading: "Names", lines: ["Gollum"] }], cardId: "c1" })).toBe("panel");
    expect(dialTap({ lists: [] })).toBe("panel");
    expect(dialTap({ cardId: "c1", pile: "victory" })).toBe("card");
    expect(dialTap({ pile: "victory" })).toBe("pile");
    expect(dialTap({})).toBeNull();
  });

  it("hints the tap the dial does, never the threat dial's engagement words", () => {
    expect(dialHint({ lists: [], cardId: "c1" })).toBe("Shows the dial's panel");
    expect(dialHint({ cardId: "c1", extra: ["c2"] })).toBe("Shows the stage and its cards");
    expect(dialHint({ cardId: "c1" })).toBe("Shows the card");
    expect(dialHint({ pile: "victory" })).toBe("Shows the cards");
    expect(dialHint({})).toBeUndefined();
  });
});
