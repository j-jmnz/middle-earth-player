// The hand by key (hand-keys.ts): which card an arrow lifts, and when a hand takes keys at all.
import { describe, expect, it } from "vitest";

import { arrowLift, endConfirm, handState, registerHand, registerHandGate, runHand, type HandAct } from "./hand-keys.ts";
import { tableKey } from "../../../ui/web/table-shortcuts.ts";

const hand = (ready: boolean, keyed: boolean, ran: HandAct[] = [], open = keyed) => ({ ready: () => ready, keyed: () => keyed, open: () => open, run: (act: HandAct) => void ran.push(act) });

describe("arrowLift", () => {
  it("lifts the first card on Right and the last on Left when the hand is down", () => {
    expect(arrowLift("next", 5, false, -1)).toBe(0);
    expect(arrowLift("prev", 5, false, -1)).toBe(4);
  });

  it("moves one card along an open hand, never past either end", () => {
    expect(arrowLift("next", 5, true, 2)).toBe(3);
    expect(arrowLift("prev", 5, true, 2)).toBe(1);
    expect(arrowLift("next", 5, true, 4)).toBe(4);
    expect(arrowLift("prev", 5, true, 0)).toBe(0);
  });

  it("lifts nothing in an empty hand", () => {
    expect(arrowLift("next", 0, false, -1)).toBe(-1);
  });
});

describe("handState", () => {
  it("takes no key with no hand, no gate, an empty or live hand, or a layer over the table", () => {
    expect(handState()).toEqual({ ready: false, keyed: false, open: false, confirms: false });
    const unbindHand = registerHand(hand(true, true));
    expect(handState().ready).toBe(false);
    let clear = false;
    const unbindGate = registerHandGate(() => clear);
    expect(handState()).toEqual({ ready: false, keyed: false, open: false, confirms: false });
    clear = true;
    expect(handState()).toEqual({ ready: true, keyed: true, open: true, confirms: false });
    unbindGate();
    unbindHand();
  });

  it("is open but not keyed for a hand the pointer opened, and Up then shows its card while Enter, Down and Escape stay the page's", () => {
    const unbindHand = registerHand(hand(true, false, [], true));
    const unbindGate = registerHandGate(() => true);
    const now = handState();
    expect(now).toEqual({ ready: true, keyed: false, open: true, confirms: false });
    expect(tableKey({ key: "ArrowUp" }, true, now.keyed, false, now.open)).toEqual({ kind: "hand", act: "look" });
    for (const key of ["Enter", "Escape"]) expect(tableKey({ key }, true, now.keyed, false, now.open)).not.toEqual({ kind: "hand", act: expect.anything() });
    expect(tableKey({ key: "ArrowDown" }, true, now.keyed, false, now.open)).toEqual({ kind: "unlook" });
    unbindGate();
    unbindHand();
  });

  it("is never keyed while it takes no key, so Escape stays the table's Back under a preview", () => {
    const unbindHand = registerHand(hand(true, true));
    const unbindGate = registerHandGate(() => false);
    expect(tableKey({ key: "Escape" }, true, handState().keyed)).toEqual({ kind: "escape" });
    unbindGate();
    unbindHand();
  });

  it("reaches the latest hand, then the one under it once that one is gone", () => {
    const first: HandAct[] = [];
    const second: HandAct[] = [];
    const unbindGate = registerHandGate(() => true);
    const unbindFirst = registerHand(hand(true, false, first));
    const unbindSecond = registerHand(hand(true, false, second));
    runHand("next");
    unbindSecond();
    runHand("prev");
    unbindFirst();
    runHand("next");
    expect([first, second]).toEqual([["prev"], ["next"]]);
    unbindGate();
  });

  it("leaves the next Enter to confirm only after Enter opened a card from a hand a key raised", () => {
    const unbindGate = registerHandGate(() => true);
    const unbindKeyed = registerHand(hand(true, true));
    runHand("play");
    expect(handState().confirms).toBe(true);
    endConfirm();
    expect(handState().confirms).toBe(false);
    runHand("next");
    expect(handState().confirms).toBe(false);
    unbindKeyed();
    const unbindPointer = registerHand(hand(true, false));
    runHand("play");
    expect(handState().confirms).toBe(false);
    unbindPointer();
    unbindGate();
  });
});
