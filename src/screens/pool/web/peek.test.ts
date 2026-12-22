import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GRACE_MS, REST_MS, peek, peekedCard } from "./peek.canvaskit";

describe("the card under a resting pointer", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    peek.dismiss();
    vi.useRealTimers();
  });

  it("shows once the pointer rests, not while it crosses", () => {
    peek.enter("01001");
    vi.advanceTimersByTime(REST_MS - 1);
    expect(peekedCard()).toBeNull();
    peek.leave();
    peek.enter("01002");
    vi.advanceTimersByTime(REST_MS);
    expect(peekedCard()).toBe("01002");
  });

  it("stays while the pointer is on the pane and goes after it leaves", () => {
    peek.enter("01001");
    vi.advanceTimersByTime(REST_MS);
    peek.leave();
    vi.advanceTimersByTime(GRACE_MS - 1);
    peek.stay();
    vi.advanceTimersByTime(GRACE_MS * 3);
    expect(peekedCard()).toBe("01001");
    peek.leave();
    vi.advanceTimersByTime(GRACE_MS);
    expect(peekedCard()).toBeNull();
  });

  it("is cleared at once by Escape or a click", () => {
    peek.enter("01001");
    vi.advanceTimersByTime(REST_MS);
    peek.dismiss();
    expect(peekedCard()).toBeNull();
  });

  it("drops a card that left the list, shown or still resting, and keeps one still in it", () => {
    peek.enter("01001");
    vi.advanceTimersByTime(REST_MS);
    peek.listed([{ code: "01001" }, { code: "01002" }]);
    expect(peekedCard()).toBe("01001");
    peek.listed([{ code: "01002" }]);
    expect(peekedCard()).toBeNull();
    peek.enter("01003");
    peek.listed([{ code: "01002" }]);
    vi.advanceTimersByTime(REST_MS);
    expect(peekedCard()).toBeNull();
  });
});
