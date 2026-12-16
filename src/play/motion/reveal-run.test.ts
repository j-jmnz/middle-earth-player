// The steps of a run that waits for taps: its legs, its stops and a touch (reveal-run.ts).
import { describe, expect, it } from "vitest";

import { arriveAt, jumpLeg, legOf, nextLeg, startRun, touchOf } from "./reveal-run.ts";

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

describe("a run that waits for taps", () => {
  // Two cards: full size at 380 and 1280 ms on a 2000 ms card clock and a 2400 ms token clock.
  const begun = startRun(7, [380, 1280], 2000, 2400);

  it("waits at each stop, then runs both clocks to their ends and ends once", () => {
    const first = nextLeg(begun);
    expect(first.leg).toEqual(legOf(0, 380, 2000, 2400));
    const one = arriveAt(first.run, first.run.leg);
    expect(one.wait).toEqual({ at: 7, index: 0, count: 2 });
    if (!one.run) throw new Error("waits");
    const second = nextLeg(one.run);
    expect(second.leg).toEqual(legOf(380, 1280, 2000, 2400));
    const two = arriveAt(second.run, second.run.leg);
    expect(two.wait).toEqual({ at: 7, index: 1, count: 2 });
    if (!two.run) throw new Error("waits");
    const last = nextLeg(two.run);
    expect(last.leg).toEqual(legOf(1280, null, 2000, 2400));
    expect(arriveAt(last.run, last.run.leg)).toEqual({ run: null, wait: null, stale: false });
  });

  it("takes no end of a leg twice: a touch that brought the card to its stop leaves the leg's own end stale", () => {
    const moving = nextLeg(begun).run;
    const touched = jumpLeg(moving);
    expect(touched.leg).toEqual(legOf(0, 380, 2000, 2400));
    expect(touched.wait).toEqual({ at: 7, index: 0, count: 2 });
    if (!touched.run) throw new Error("waits");
    // The animation's end, queued before the touch, comes after it.
    expect(arriveAt(touched.run, moving.leg)).toMatchObject({ stale: true, wait: null });
    expect(arriveAt(touched.run, moving.leg).run).toBe(touched.run);
  });

  it("ends the run when a touch comes after the last stop", () => {
    const one = arriveAt(nextLeg(begun).run, 1).run;
    const two = one && arriveAt(nextLeg(one).run, 2).run;
    if (!two) throw new Error("waits");
    expect(jumpLeg(nextLeg(two).run)).toMatchObject({ run: null, wait: null, leg: legOf(1280, null, 2000, 2400) });
  });
});

describe("a touch on the table", () => {
  const begun = startRun(7, [380, 1280], 2000, 2400);

  it("brings a card on its way to its stop, leaves one that waits, and ends a released run at once", () => {
    const moving = nextLeg(begun).run;
    expect(touchOf(moving, false)).toBe("jump");
    const waits = arriveAt(moving, moving.leg).run;
    if (!waits) throw new Error("waits");
    expect(touchOf(waits, false)).toBe("none");
    // Released (Stop holding): moving or holding at a stop, it ends as a run that moves on by itself does.
    expect(touchOf(moving, true)).toBe("finish");
    expect(touchOf(waits, true)).toBe("finish");
  });
});
