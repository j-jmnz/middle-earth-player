// The web's fail on a first touch (touches-fail.ts): a gesture that fails itself in `onTouchesDown` is begun first, so the fail takes before react-native-gesture-handler
// on the web begins it; one that does not fail is not begun, so its own begin (the scrub's 150 ms hold) still runs; and a gesture is changed once (issue #436).
import { describe, expect, it } from "vitest";

import { beginningFail, failOnTouchesDown } from "./touches-fail.ts";

type Manager = Parameters<typeof beginningFail>[0];

function manager(calls: string[]): Manager {
  return { handlerTag: 7, begin: () => void calls.push("begin"), activate: () => void calls.push("activate"), end: () => void calls.push("end"), fail: () => void calls.push("fail") };
}

// A gesture as the race holds it: its handlers, and the builder that sets `onTouchesDown`.
function gesture(own?: (event: unknown, manager: Manager) => void) {
  const g = {
    handlers: { onTouchesDown: own },
    onTouchesDown(callback: (event: unknown, manager: Manager) => void) {
      g.handlers.onTouchesDown = callback;
      return g;
    },
  };
  return g;
}

const raceOf = (...gestures: unknown[]) => ({ toGestureArray: () => gestures }) as unknown as Parameters<typeof failOnTouchesDown>[0];

describe("the fail on a first touch", () => {
  it("begins the gesture before it fails, and leaves the other calls as they are", () => {
    const calls: string[] = [];
    const wrapped = beginningFail(manager(calls));
    expect(wrapped.handlerTag).toBe(7);
    wrapped.fail();
    expect(calls).toEqual(["begin", "fail"]);
    wrapped.activate();
    wrapped.end();
    expect(calls).toEqual(["begin", "fail", "activate", "end"]);
  });

  it("begins and fails a press the gesture refuses, and does not begin one it keeps", () => {
    const scrub = gesture((event, m) => {
      if (event === "off the hand") m.fail();
    });
    const tap = gesture();
    failOnTouchesDown(raceOf(scrub, tap));
    expect(tap.handlers.onTouchesDown).toBeUndefined();
    const off: string[] = [];
    scrub.handlers.onTouchesDown?.("off the hand", manager(off));
    expect(off).toEqual(["begin", "fail"]);
    const on: string[] = [];
    scrub.handlers.onTouchesDown?.("on the hand", manager(on));
    expect(on).toEqual([]);
  });

  it("changes a gesture once, however often the race is handed in", () => {
    const scrub = gesture((_, m) => m.fail());
    const race = raceOf(scrub);
    failOnTouchesDown(race);
    failOnTouchesDown(race);
    const calls: string[] = [];
    scrub.handlers.onTouchesDown?.(null, manager(calls));
    expect(calls).toEqual(["begin", "fail"]);
  });
});
