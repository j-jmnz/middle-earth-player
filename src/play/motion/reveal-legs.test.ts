// A run of revealed cards that waits for taps (docs/design-system-table.md, Motion, Reveal; motion/reveal-steps.ts): each leg of its two clocks.
import { describe, expect, it } from "vitest";

import { legOf } from "./reveal.ts";

describe("legOf", () => {
  it("runs the card clock and the token clock in step to a stop", () => {
    // A 4000 ms card clock and a 5000 ms token clock, from the start to a stop at 380 ms.
    expect(legOf(0, 380, 4000, 5000)).toEqual({ card: 380 / 4000, cardMs: 380, fx: 380 / 5000, fxMs: 380 });
    // From that stop to the next, at 1280 ms: 900 ms on both.
    expect(legOf(380, 1280, 4000, 5000)).toEqual({ card: 1280 / 4000, cardMs: 900, fx: 1280 / 5000, fxMs: 900 });
  });

  it("runs each clock to its own end after the last stop", () => {
    expect(legOf(1280, null, 4000, 5000)).toEqual({ card: 1, cardMs: 2720, fx: 1, fxMs: 3720 });
    // A token clock shorter than the stop is already at its end, and one of length 0 has none to run.
    expect(legOf(0, 380, 4000, 200)).toEqual({ card: 380 / 4000, cardMs: 380, fx: 1, fxMs: 200 });
    expect(legOf(380, 1280, 4000, 200)).toMatchObject({ fx: 1, fxMs: 0 });
    expect(legOf(0, null, 4000, 0)).toMatchObject({ fx: 1, fxMs: 0 });
  });
});
