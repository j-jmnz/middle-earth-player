// The card drawn lifted on the web (scrub-open.canvaskit.ts): a finger's scrub card, else the card the mouse or keys lifted, which opens no scrub.
import { afterEach, describe, expect, it, vi } from "vitest";

import { scrubOpen, scrubUnder, subscribeScrub } from "./scrub-open.canvaskit.ts";
import { scrubMoved, setScrubOpen } from "./scrub-open.ts";
import { setScrubUnder } from "./web/scrub-under.ts";

afterEach(() => {
  setScrubOpen(false);
  setScrubUnder(-1);
});

describe("scrubUnder on the web", () => {
  it("is the card the mouse lifted, and the hand it lifts is no open scrub", () => {
    setScrubUnder(3);
    expect(scrubUnder()).toBe(3);
    expect(scrubOpen()).toBe(false);
    setScrubUnder(-1);
    expect(scrubUnder()).toBe(-1);
  });

  it("is the finger's card while a scrub is open", () => {
    setScrubUnder(3);
    scrubMoved(1, true, true);
    expect(scrubUnder()).toBe(1);
    expect(scrubOpen()).toBe(true);
  });

  it("tells a listener of either store, and stops after the unsubscribe", () => {
    const heard = vi.fn();
    const stop = subscribeScrub(heard);
    setScrubUnder(2);
    scrubMoved(0, true, true);
    expect(heard).toHaveBeenCalledTimes(2);
    stop();
    setScrubUnder(4);
    expect(heard).toHaveBeenCalledTimes(2);
  });
});
