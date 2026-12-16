// Which waiting room the player looks at, and who hears when it changes.
import { describe, expect, it, vi } from "vitest";

import { lookingAt, onLookingChange, setLookingAt } from "./looking";

describe("the waiting room on screen", () => {
  it("holds the code that was set and tells its listeners on each change, until they stop", () => {
    const heard = vi.fn();
    const off = onLookingChange(heard);
    setLookingAt("a");
    expect(lookingAt()).toBe("a");
    setLookingAt(null);
    expect(lookingAt()).toBeNull();
    expect(heard).toHaveBeenCalledTimes(2);
    off();
    setLookingAt("b");
    expect(heard).toHaveBeenCalledTimes(2);
    setLookingAt(null);
  });
});
