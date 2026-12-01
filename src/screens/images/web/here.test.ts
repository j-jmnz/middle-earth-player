import { afterEach, describe, expect, it, vi } from "vitest";

import { epoch, flush, heldKeys, isHere, isHeld, markDropped, markFailed, markHeld, noteAbsent, resetHere, setOnline, subscribeEpoch, subscribeKey, subscribeVersion, version } from "./here";

afterEach(() => resetHere());

describe("which pictures can be shown", () => {
  it("shows a picture online until its load fails, and offline only what is kept", () => {
    expect(isHere("a")).toBe(true);
    markFailed("a");
    expect(isHere("a")).toBe(false);
    setOnline(true);
    expect(isHere("a")).toBe(false);
    setOnline(false);
    setOnline(true);
    expect(isHere("a")).toBe(true);
    setOnline(false);
    expect(isHere("a")).toBe(false);
    markHeld(["a"]);
    expect(isHere("a")).toBe(true);
    expect(isHeld("a")).toBe(true);
    markDropped(["a"]);
    expect(isHere("a")).toBe(false);
    expect(heldKeys().size).toBe(0);
  });

  it("does not mark a kept picture failed", () => {
    markHeld(["a"]);
    markFailed("a");
    setOnline(false);
    expect(isHere("a")).toBe(true);
  });
});

describe("what the screens are told", () => {
  it("tells a key's listener when its picture lands, once per flush", () => {
    const key = vi.fn();
    const stop = subscribeKey("a", key);
    markHeld(["a", "b"]);
    markDropped(["a"]);
    expect(key).not.toHaveBeenCalled();
    flush();
    expect(key).toHaveBeenCalledTimes(1);
    stop();
    markHeld(["a"]);
    flush();
    expect(key).toHaveBeenCalledTimes(1);
  });

  it("moves the table's epoch only for a picture it asked for, or a change of network", () => {
    const table = vi.fn();
    subscribeEpoch(table);
    markHeld(["x"]);
    flush();
    expect(table).not.toHaveBeenCalled();
    noteAbsent("y");
    markHeld(["y"]);
    flush();
    expect(table).toHaveBeenCalledTimes(1);
    expect(epoch()).toBe(1);
    setOnline(false);
    flush();
    expect(epoch()).toBe(2);
  });

  it("moves the version when any picture arrives or leaves", () => {
    const listener = vi.fn();
    subscribeVersion(listener);
    markHeld(["a"]);
    markHeld(["a"]);
    flush();
    expect(version()).toBe(1);
    markDropped(["a"]);
    flush();
    expect(version()).toBe(2);
    flush();
    expect(version()).toBe(2);
  });

  it("announces on its own timer", () => {
    vi.useFakeTimers();
    const listener = vi.fn();
    subscribeVersion(listener);
    markHeld(["a"]);
    vi.advanceTimersByTime(300);
    expect(listener).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("bounds the pictures it remembers asking for", () => {
    for (let n = 0; n < 1000; n += 1) noteAbsent(`k${n}`);
    markHeld(["k0"]);
    flush();
    expect(epoch()).toBe(0);
    markHeld(["k999"]);
    flush();
    expect(epoch()).toBe(1);
  });
});
