// The top bar's Pauses words (pause-trail.ts): what the table passed since the player's last answer, and the pause it reaches next.
import { beforeEach, describe, expect, it } from "vitest";

import { pauseTrail, trailWords } from "./pause-trail.ts";

describe("the pause trail", () => {
  beforeEach(() => {
    pauseTrail.getState().reset();
    pauseTrail.getState().setNext(null);
  });

  it("says what was passed, then the next pause, and nothing when there is neither", () => {
    expect(trailWords(0, null)).toBeNull();
    expect(trailWords(0, "Shadow")).toBe("Next: Shadow");
    expect(trailWords(3, null)).toBe("Passed 3");
    expect(trailWords(3, "Shadow")).toBe("Passed 3 \u00B7 Next: Shadow");
  });

  it("counts each window once until it is reset, and keeps its state object when nothing changes", () => {
    const { add, reset, setNext } = pauseTrail.getState();
    // Two seats pass the same window: it is one window.
    add(["1:3.4:", "1:3.4:", "1:4.2:"]);
    add(["1:4.2:", "1:5.2:"]);
    expect(pauseTrail.getState().passed).toBe(3);
    const before = pauseTrail.getState();
    add([]);
    setNext(null);
    expect(pauseTrail.getState()).toBe(before);
    setNext("Planning");
    reset();
    expect(pauseTrail.getState()).toMatchObject({ passed: 0, last: null, next: "Planning" });
    const after = pauseTrail.getState();
    reset();
    expect(pauseTrail.getState()).toBe(after);
  });
});
