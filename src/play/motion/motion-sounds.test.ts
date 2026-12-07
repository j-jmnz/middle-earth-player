// The sounds of a state's card motions and token pops (docs/design-system-table.md, Sound): which sound each motion makes, when, and
// one of a kind a state.
import { describe, expect, it } from "vitest";

import type { CardSlot, SlotKind, SlotZone } from "../layout/layout.ts";
import { MOTION } from "../../ui/motion-tokens.ts";
import { fxCues, motionCues, passedCues } from "./motion-sounds.ts";
import { AT_REST, type Ghost, type Motion } from "./motion.ts";

function slot(id: string, zone: SlotZone, over: Partial<CardSlot> = {}, kind: SlotKind = "card"): CardSlot {
  return { x: 0, y: 0, w: 50, h: 70, id, code: id, zone, kind, exhausted: false, faceDown: false, landscape: false, resources: 0, damage: 0, progress: 0, tilt: 0, count: 0, committed: false, ...over };
}

const moved = (over: Partial<Motion>): Motion => ({ ...AT_REST, dx: 10, ...over });

describe("motion sounds", () => {
  it("lands a played card at the end of its glide and draws once for cards drawn together", () => {
    const slots = [slot("p", "play"), slot("h1", "hand"), slot("h2", "hand")];
    const motions = new Map([
      ["p", moved({ land: "squash", delay: 0 })],
      ["h1", moved({ arc: 18, flip: true, delay: 90 })],
      ["h2", moved({ arc: 18, flip: true, delay: 180 })],
    ]);
    expect(motionCues(motions, [], slots, new Set(), false)).toEqual([
      { at: 90, slot: "card.draw" },
      { at: MOTION.lift.ms + MOTION.glide.ms, slot: "card.land" },
    ]);
  });

  it("turns a revealed card, deals a shadow card and turns an exhausted or readied card", () => {
    const slots = [slot("e", "staging"), slot("s", "engaged", {}, "shadow"), slot("x", "play", { exhausted: true }), slot("r", "play")];
    const motions = new Map([
      ["e", moved({ flip: true, land: "pop", delay: 40 })],
      ["s", moved({ delay: 10 })],
      ["x", { ...AT_REST, fromRot: 0, toRot: Math.PI / 2 }],
      ["r", { ...AT_REST, fromRot: Math.PI / 2, toRot: 0, delay: 5 }],
    ]);
    expect(motionCues(motions, [], slots, new Set(["x", "r"]), false).map((cue) => cue.slot)).toEqual(["card.exhaust", "card.ready", "dread.shadow", "card.flip"]);
  });

  it("sounds a character made unconscious as an exhaust and one readied from it as a ready (hob.unconscious-characters)", () => {
    const down = new Map([["u", { ...AT_REST, fromRot: 0, toRot: Math.PI }]]);
    expect(motionCues(down, [], [slot("u", "play", { unconscious: true })], new Set(["u"]), false).map((cue) => cue.slot)).toEqual(["card.exhaust"]);
    const up = new Map([["u", { ...AT_REST, fromRot: Math.PI, toRot: 0 }]]);
    expect(motionCues(up, [], [slot("u", "play")], new Set(["u"]), false).map((cue) => cue.slot)).toEqual(["card.ready"]);
  });

  it("makes no sound for a card that only shifts, and discards when a card shakes away", () => {
    const slots = [slot("a", "play")];
    const ghost = { slot: slot("g", "play"), dx: 0, dy: 0, scale: 1, rot: 0, leave: "shake" } as Ghost;
    expect(motionCues(new Map([["a", moved({})]]), [], slots, new Set(["a"]), false)).toEqual([]);
    expect(motionCues(new Map(), [ghost], slots, new Set(), false)).toEqual([{ at: 0, slot: "card.discard" }]);
    expect(motionCues(new Map(), [{ ...ghost, leave: "glide" }], slots, new Set(), false)).toEqual([]);
  });

  it("deals a shadow card only when it is new, and leaves the discard to a spotlight that killed", () => {
    const slots = [slot("s", "engaged", {}, "shadow")];
    const ghost = { slot: slot("g", "play"), dx: 0, dy: 0, scale: 1, rot: 0, leave: "shake" } as Ghost;
    expect(motionCues(new Map([["s", moved({})]]), [], slots, new Set(["s"]), false)).toEqual([]);
    expect(motionCues(new Map(), [ghost], slots, new Set(), true)).toEqual([]);
  });

  it("pops a resource, damage or progress placed, and the removal of any token", () => {
    const fx = [
      { delta: { cardId: "a", token: "resources" as const, change: 1 }, start: 0 },
      { delta: { cardId: "b", token: "resources" as const, change: 2 }, start: 10 },
      { delta: { cardId: "c", token: "damage" as const, change: 2 }, start: 20 },
      { delta: { cardId: "d", token: "progress" as const, change: -3 }, start: 30 },
    ];
    expect(fxCues(fx)).toEqual([
      { at: 0, slot: "token.resource" },
      { at: 20, slot: "token.damage" },
      { at: 30, slot: "token.remove" },
    ]);
  });
});

describe("passedCues", () => {
  // Cues at 100 and 500 ms on a 1000 ms clock.
  const times = [100, 500];

  it("plays the cues a forward frame passes, and none for a jump to the end or back to the start", () => {
    expect(passedCues(0.2, 0, 1000, times, -1)).toEqual([0]);
    expect(passedCues(0.6, 0.2, 1000, times, -1)).toEqual([1]);
    expect(passedCues(1, 0.2, 1000, times, -1)).toEqual([]);
    expect(passedCues(0, 0.6, 1000, times, -1)).toEqual([]);
    expect(passedCues(0.2, null, 1000, times, -1)).toEqual([]);
  });

  it("plays nothing for a touch's jump to a stop, and the cues after the stop as the next leg leaves it", () => {
    // A touch set the clock from 0.05 to a stop at 0.6, over both cues: none plays.
    expect(passedCues(0.6, 0.05, 1000, times, 0.6)).toEqual([]);
    // The next leg's first frame leaves the stop and plays only what is after it.
    expect(passedCues(0.65, 0.6, 1000, [100, 500, 620], 0.6)).toEqual([2]);
  });
});
