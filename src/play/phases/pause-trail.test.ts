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

  it("counts the passes until it is reset, and keeps its state object when nothing changes", () => {
    const { add, reset, setNext } = pauseTrail.getState();
    add(2);
    add(1);
    expect(pauseTrail.getState().passed).toBe(3);
    const before = pauseTrail.getState();
    add(0);
    setNext(null);
    expect(pauseTrail.getState()).toBe(before);
    setNext("Planning");
    reset();
    expect(pauseTrail.getState()).toMatchObject({ passed: 0, next: "Planning" });
    const after = pauseTrail.getState();
    reset();
    expect(pauseTrail.getState()).toBe(after);
  });
});
