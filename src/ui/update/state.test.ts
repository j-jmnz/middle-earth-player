import { describe, expect, it } from "vitest";

import { needsNewer, updateState, type FoundUpdate, type UpdateInputs } from "./state";

const running = { engine: 10, protocol: 1 };
const base: UpdateInputs = { running, minimum: null, update: null, asked: false, inApp: true };
const found = (change: Partial<FoundUpdate> = {}): FoundUpdate => ({ engine: 12, protocol: 1, ready: false, ...change });

describe("needsNewer", () => {
  it("is true only when the table's engine or protocol is above the build's", () => {
    expect(needsNewer(running, null)).toBe(false);
    expect(needsNewer(running, { engine: 10 })).toBe(false);
    expect(needsNewer(running, { engine: 11 })).toBe(true);
    expect(needsNewer(running, { protocol: 2 })).toBe(true);
    expect(needsNewer(running, { engine: 9, protocol: 1 })).toBe(false);
    expect(needsNewer(running, {})).toBe(false);
  });
});

describe("updateState", () => {
  it("is current when no table asks and nothing waits", () => {
    expect(updateState(base)).toEqual({ kind: "current" });
    expect(updateState({ ...base, minimum: { engine: 10 }, update: found() })).toEqual({ kind: "current" });
  });

  it("is update ready when a downloaded update waits and no table needs it", () => {
    expect(updateState({ ...base, update: found({ ready: true }) })).toEqual({ kind: "update-ready" });
    expect(updateState({ ...base, update: found({ ready: false }) })).toEqual({ kind: "current" });
  });

  it("needs an update for a table whose version is above the build's, when the build can take one", () => {
    expect(updateState({ ...base, minimum: { engine: 11 } })).toEqual({ kind: "update-needed", ready: false });
    expect(updateState({ ...base, minimum: { engine: 11 }, update: found() })).toEqual({ kind: "update-needed", ready: false });
    expect(updateState({ ...base, minimum: { engine: 11 }, update: found({ ready: true }) })).toEqual({ kind: "update-needed", ready: true });
    expect(updateState({ ...base, minimum: { protocol: 2 }, update: found({ protocol: 2, ready: true }) })).toEqual({ kind: "update-needed", ready: true });
  });

  it("takes an update whose manifest names no number to reach the table's", () => {
    expect(updateState({ ...base, minimum: { engine: 11 }, update: found({ engine: null, protocol: null, ready: true }) })).toEqual({ kind: "update-needed", ready: true });
  });

  it("is not available here when the build cannot update in the app", () => {
    expect(updateState({ ...base, inApp: false, minimum: { engine: 11 } })).toEqual({ kind: "update-needed-here-not-available" });
    expect(updateState({ ...base, inApp: false, minimum: { engine: 11 }, update: found() })).toEqual({ kind: "update-needed-here-not-available" });
  });

  it("is not available here when the source was asked and has nothing, or only an update that falls short", () => {
    expect(updateState({ ...base, asked: true, minimum: { engine: 11 } })).toEqual({ kind: "update-needed-here-not-available" });
    expect(updateState({ ...base, minimum: { engine: 13 }, update: found({ engine: 12, ready: true }) })).toEqual({ kind: "update-needed-here-not-available" });
    expect(updateState({ ...base, minimum: { protocol: 2 }, update: found({ protocol: 1 }) })).toEqual({ kind: "update-needed-here-not-available" });
  });
});
