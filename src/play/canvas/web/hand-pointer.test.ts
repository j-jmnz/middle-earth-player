// The mouse's hand decisions (hand-pointer.ts): the move's act, which press holds the hover, what a click did to the table, the pointer leaving the canvas, the lift across
// a change of cards and what a right click opens. The layouts are the ones layout.ts makes (test/harness/web/hand-layout.ts).
import { describe, expect, it } from "vitest";

import { afterTap, contextTarget, GRACE_MS, holdsHover, hoverAct, leavesCanvas, liftAfter } from "./hand-pointer.ts";
import { restingHand } from "../../../../test/harness/web/hand-layout.ts";
import type { CardSlot } from "../../layout/layout.ts";

describe("hoverAct", () => {
  it("raises the hand for a pointer on it, open or not", () => {
    expect(hoverAct({ onCanvas: true, next: 2, open: false, near: false })).toBe("raise");
    expect(hoverAct({ onCanvas: true, next: 0, open: true, near: false })).toBe("raise");
  });

  it("gives an open hand a grace when the pointer slips outside it, as the grace is a gesture threshold and stays under reduced motion", () => {
    expect(hoverAct({ onCanvas: true, next: -1, open: true, near: false })).toBe("grace");
    expect(GRACE_MS).toBeGreaterThan(0);
  });

  it("holds an open hand as it is while the pointer is close to a risen card, and opens nothing for a hand that is down", () => {
    expect(hoverAct({ onCanvas: true, next: -1, open: true, near: true })).toBe("hold");
    expect(hoverAct({ onCanvas: true, next: -1, open: false, near: true })).toBe("idle");
    expect(hoverAct({ onCanvas: false, next: -1, open: true, near: true })).toBe("close");
  });

  it("closes at once when the canvas is not what the pointer is over: a sheet, the command column, or a spotlight that plays", () => {
    expect(hoverAct({ onCanvas: false, next: -1, open: true, near: false })).toBe("close");
  });

  it("does nothing to a hand that is down", () => {
    expect(hoverAct({ onCanvas: true, next: -1, open: false, near: false })).toBe("idle");
    expect(hoverAct({ onCanvas: false, next: -1, open: false, near: false })).toBe("idle");
  });
});

describe("holdsHover", () => {
  it("holds nothing for a click on a risen card, so what the table did with the tap decides", () => {
    expect(holdsHover({ card: 3, open: true, onHand: true })).toBe(false);
  });

  it("holds the hover down after a press on the resting hand, or on an open hand but off its cards", () => {
    expect(holdsHover({ card: -1, open: false, onHand: true })).toBe(true);
    expect(holdsHover({ card: -1, open: true, onHand: false })).toBe(true);
  });

  it("holds nothing for a press away from the hand", () => {
    expect(holdsHover({ card: -1, open: false, onHand: false })).toBe(false);
  });
});

describe("afterTap", () => {
  const before = restingHand(5, 1280).slots;
  const id = (before.filter((slot) => slot.zone === "hand")[2] as CardSlot).id;

  it("lowers the hand when the table raised the clicked card to be played (a sheet or a question is open)", () => {
    const after = restingHand(5, 1280, undefined, id).slots;
    expect(afterTap(before, after, id)).toBe("lowers");
  });

  it("keeps the hand risen after a pick inside the hand, where the cards stay where they were", () => {
    expect(afterTap(before, restingHand(5, 1280).slots, id)).toBe("stays");
  });

  it("keeps the hand risen when the clicked card left the hand, or the table did not answer", () => {
    expect(afterTap(before, before.filter((slot) => slot.id !== id), id)).toBe("stays");
    expect(afterTap(before, before, id)).toBe("stays");
    expect(afterTap([], before, id)).toBe("stays");
  });

  it("is the same at the widths the web draws", () => {
    for (const width of [844, 1920, 3440]) {
      const rest = restingHand(7, width).slots;
      const card = (rest.filter((slot) => slot.zone === "hand")[3] as CardSlot).id;
      expect(afterTap(rest, restingHand(7, width, undefined, card).slots, card), `${width}`).toBe("lowers");
      expect(afterTap(rest, restingHand(7, width).slots, card), `${width}`).toBe("stays");
    }
  });
});

describe("leavesCanvas", () => {
  const canvas = { canvas: true };
  const sheet = { canvas: false };
  const isCanvas = (node: unknown) => (node as { canvas?: boolean } | null)?.canvas === true;

  it("says the pointer left for a sheet that slid over the canvas, the command column or the window", () => {
    expect(leavesCanvas(canvas, sheet, isCanvas)).toBe(true);
    expect(leavesCanvas(canvas, null, isCanvas)).toBe(true);
  });

  it("says nothing for a move between canvases or for an event of another element", () => {
    expect(leavesCanvas(canvas, canvas, isCanvas)).toBe(false);
    expect(leavesCanvas(sheet, canvas, isCanvas)).toBe(false);
    expect(leavesCanvas(sheet, null, isCanvas)).toBe(false);
  });
});

describe("liftAfter", () => {
  it("keeps the lift on the same card when the hand's cards change, and says it is the same card", () => {
    expect(liftAfter(["a", "b", "c", "d"], 2, ["a", "c", "d"])).toEqual({ index: 1, kept: true });
    expect(liftAfter(["a", "b", "c"], 1, ["x", "a", "b", "c"])).toEqual({ index: 2, kept: true });
    expect(liftAfter(["a", "b", "c"], 1, ["a", "b", "c"])).toEqual({ index: 1, kept: true });
  });

  it("goes to the nearest place when the lifted card left the hand (a card played)", () => {
    expect(liftAfter(["a", "b", "c"], 1, ["a", "c"])).toEqual({ index: 1, kept: false });
    expect(liftAfter(["a", "b", "c"], 2, ["a", "b"])).toEqual({ index: 1, kept: false });
  });

  it("lifts nothing when nothing was lifted or the hand is empty", () => {
    expect(liftAfter(["a", "b"], -1, ["a", "b"])).toEqual({ index: -1, kept: false });
    expect(liftAfter(["a"], 0, [])).toEqual({ index: -1, kept: false });
  });
});

describe("contextTarget", () => {
  const slot = (over: Partial<CardSlot>): CardSlot => ({ id: "s", code: "c", zone: "play", kind: "card", exhausted: false, faceDown: false, landscape: false, resources: 0, damage: 0, progress: 0, tilt: 0, count: 0, committed: false, x: 0, y: 0, w: 1, h: 1, ...over });

  it("opens the risen card under the pointer first", () => {
    expect(contextTarget("r", slot({ id: "t" }))).toEqual({ kind: "preview", id: "r" });
    expect(contextTarget("r", undefined)).toEqual({ kind: "preview", id: "r" });
  });

  it("opens a pile's list, a face-up, held or dead card, and the location a facedown card lies under", () => {
    expect(contextTarget(undefined, slot({ id: "p", kind: "pile" }))).toEqual({ kind: "pile", id: "p" });
    expect(contextTarget(undefined, slot({ id: "u" }))).toEqual({ kind: "preview", id: "u" });
    expect(contextTarget(undefined, slot({ id: "h", faceDown: true, held: true }))).toEqual({ kind: "preview", id: "h" });
    expect(contextTarget(undefined, slot({ id: "d", faceDown: true, dead: true }))).toEqual({ kind: "preview", id: "d" });
    expect(contextTarget(undefined, slot({ id: "f", faceDown: true, opens: "loc" }))).toEqual({ kind: "preview", id: "loc" });
  });

  it("opens nothing for an empty point or a plain facedown card", () => {
    expect(contextTarget(undefined, undefined)).toEqual({ kind: "none" });
    expect(contextTarget(undefined, slot({ faceDown: true }))).toEqual({ kind: "none" });
  });
});
