// The Pauses panel's store and the table's reading layer agree after one step, whichever changed (use-pauses-bridge.ts).
import { describe, expect, it } from "vitest";

import { bridgeStep } from "./use-pauses-bridge.ts";

describe("the Pauses bridge", () => {
  const closed = { wanted: false, open: false };
  const both = { wanted: true, open: true };

  it("writes nothing while the two agree", () => {
    expect(bridgeStep(closed, closed)).toBeNull();
    expect(bridgeStep(closed, both)).toBeNull();
  });

  it("follows the store's request: S, the button or the menu's row opens the reading, and closes it", () => {
    expect(bridgeStep(closed, { wanted: true, open: false })).toBe("reading");
    expect(bridgeStep(both, { wanted: false, open: true })).toBe("reading");
  });

  it("tells the store what the reading did: the rail opened the panel, another panel or Back replaced it", () => {
    expect(bridgeStep(closed, { wanted: false, open: true })).toBe("store");
    expect(bridgeStep(both, { wanted: true, open: false })).toBe("store");
  });

  it("takes the reading as the truth when neither changed, so a store left open at the mount starts no loop", () => {
    const stale = { wanted: true, open: false };
    expect(bridgeStep(stale, stale)).toBe("store");
    // The step after it agrees.
    expect(bridgeStep(stale, closed)).toBeNull();
  });
});
