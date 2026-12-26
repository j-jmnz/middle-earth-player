// The reading of the pads (pad-loop.ts): one frame asked for at a time, whatever a press does.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { keyPrefs } from "../key-prefs.ts";
import { startPadLoop } from "./pad-loop.ts";

let frames = new Map<number, (now: number) => void>();
let pressed = false;
let stop = () => undefined as void;

beforeEach(() => {
  frames = new Map();
  pressed = false;
  let id = 0;
  const target = { addEventListener: () => undefined, removeEventListener: () => undefined };
  vi.stubGlobal("window", target);
  vi.stubGlobal("document", { ...target, visibilityState: "visible", hasFocus: () => true, documentElement: { toggleAttribute: () => true } });
  vi.stubGlobal("navigator", { getGamepads: () => [{ index: 0, connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, at) => ({ pressed: at === 0 && pressed })) }] });
  vi.stubGlobal("requestAnimationFrame", (run: (now: number) => void) => (frames.set(++id, run), id));
  vi.stubGlobal("cancelAnimationFrame", (at: number) => frames.delete(at));
});

afterEach(() => {
  stop();
  keyPrefs.getState().update({ pad: true, padSwap: false });
  vi.unstubAllGlobals();
});

const frame = (now: number) => {
  const due = [...frames.values()];
  frames.clear();
  due.forEach((run) => run(now));
};

describe("startPadLoop", () => {
  it("keeps one frame waiting when a press changes a key preference", () => {
    stop = startPadLoop({ event: () => keyPrefs.getState().update({ padSwap: true }), scroll: () => undefined });
    frame(0);
    pressed = true;
    frame(16);
    expect(keyPrefs.getState().prefs.padSwap).toBe(true);
    expect(frames.size).toBe(1);
  });

  it("goes on after a press that throws, and ends when the Controller setting is turned off", () => {
    stop = startPadLoop({ event: () => { throw new Error("no"); }, scroll: () => undefined });
    frame(0);
    pressed = true;
    expect(() => frame(16)).toThrow("no");
    expect(frames.size).toBe(1);
    keyPrefs.getState().update({ pad: false });
    expect(frames.size).toBe(0);
  });
});
