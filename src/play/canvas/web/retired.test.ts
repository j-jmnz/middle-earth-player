// The replaced pictures a commit lets go of (retired.ts).
import { describe, expect, it } from "vitest";

import { splitRetired } from "./retired.ts";

describe("splitRetired", () => {
  it("keeps a picture the committed map still draws, and lets it go once the map without it is committed", () => {
    // `first` left the map that was just committed; `second` was replaced after that map was announced.
    const committed = new Map([["A", "second"]]);
    const now = splitRetired(["first", "second"], committed);
    expect(now).toEqual({ done: ["first"], kept: ["second"] });
    expect(splitRetired(now.kept, new Map([["A", "third"]]))).toEqual({ done: ["second"], kept: [] });
  });

  it("lets everything go when the table closes", () => {
    expect(splitRetired(["first", "second"], new Map())).toEqual({ done: ["first", "second"], kept: [] });
  });
});
