import { beforeEach, describe, expect, it, vi } from "vitest";

import { spotAt } from "../../play/layout/spots";
import type { SpotRect } from "../../play/layout/spots";
import { dialSpots, useDialSpots, type DialBox } from "./dial-boxes";

// A one-component stand-in for React's hooks: state, effects that run when their dependencies differ, effect events as plain functions, and the clean-ups.
const rig = vi.hoisted(() => {
  const slots: { value: unknown }[] = [];
  const effects: { deps: readonly unknown[] | null; cleanup: (() => void) | void }[] = [];
  const pending: (() => void)[] = [];
  const at = { state: 0, effect: 0 };
  return { slots, effects, pending, at };
});
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useState: (initial: unknown) => {
    const i = rig.at.state++;
    rig.slots[i] ??= { value: initial };
    const slot = rig.slots[i] as { value: unknown };
    return [slot.value, (next: unknown) => void (slot.value = typeof next === "function" ? (next as (was: unknown) => unknown)(slot.value) : next)];
  },
  useEffectEvent: (fn: unknown) => fn,
  useEffect: (run: () => (() => void) | void, deps: readonly unknown[]) => {
    const i = rig.at.effect++;
    const held = rig.effects[i];
    if (held && held.deps && held.deps.length === deps.length && held.deps.every((one, at) => Object.is(one, deps[at]))) return;
    rig.pending.push(() => {
      held?.cleanup?.();
      rig.effects[i] = { deps, cleanup: run() };
    });
    rig.effects[i] = held ?? { deps: null, cleanup: undefined };
  },
}));


describe("the seat threat dials as places", () => {
  it("stand above the canvas's top edge, each with its own box and the dial's touch height", () => {
    const spots = dialSpots([{ seat: 0, x: 8, w: 90, h: 44 }, { seat: 1, x: 110, w: 100, h: 44 }], 0, 1);
    expect(spots).toEqual([
      { spot: "threat:0", rect: { x: 8, y: -48, w: 90, h: 44 } },
      { spot: "threat:1", rect: { x: 110, y: -48, w: 100, h: 44 } },
    ]);
  });

  it("move up by the room a peek holds and grow with the text size", () => {
    const [first] = dialSpots([{ seat: 0, x: 8, w: 90, h: 66 }], 30, 1.5);
    expect(first?.rect).toEqual({ x: 8, y: -(30 + 6 + 66), w: 90, h: 66 });
  });

  it("take the dial's measured height, which the Text size caps below the bar's", () => {
    const [first] = dialSpots([{ seat: 0, x: 8, w: 90, h: 50 }], 0, 2);
    expect(first?.rect).toEqual({ x: 8, y: -(27 + 50), w: 90, h: 50 });
  });

  it("name no seat the protocol has no dial for", () => {
    expect(dialSpots([{ seat: 2, x: 0, w: 10, h: 44 }], 0, 1)).toEqual([]);
  });

  it("are not under a press on the canvas", () => {
    const spots = dialSpots([{ seat: 0, x: 8, w: 90, h: 44 }], 0, 1);
    expect(spotAt(spots, 20, 5)).toBeNull();
    expect(spotAt(spots, 20, -10)?.spot).toBe("threat:0");
  });
});

describe("the places are published again when the room above the canvas or the scale moves", () => {
  const boxes: DialBox[] = [{ seat: 0, x: 8, w: 90, h: 44 }];
  const sent: (readonly SpotRect[])[] = [];
  const publish = (spots: readonly SpotRect[]) => void sent.push(spots);
  let hear: ((boxes: readonly DialBox[]) => void) | undefined;
  // One render of the hook, then the effects it queued.
  const useRender = (peekRoom: number, s: number) => {
    rig.at.state = 0;
    rig.at.effect = 0;
    hear = useDialSpots(publish, peekRoom, s);
    for (const run of rig.pending.splice(0)) run();
  };
  beforeEach(() => {
    rig.slots.length = 0;
    rig.effects.length = 0;
    sent.length = 0;
  });

  it("with the same dial boxes", () => {
    useRender(0, 1);
    hear?.(boxes);
    useRender(0, 1);
    const first = sent.at(-1);
    expect(first?.[0]?.rect.y).toBe(-48);
    useRender(0, 1);
    expect(sent.at(-1)).toBe(first);
    useRender(30, 1);
    expect(sent.at(-1)?.[0]?.rect.y).toBe(-(30 + 4 + 44));
    useRender(30, 1.5);
    expect(sent.at(-1)?.[0]?.rect.y).toBe(-(30 + (52 * 1.5 - 44) / 2 + 44));
  });

  it("keeps the state when the same boxes come again", () => {
    useRender(0, 1);
    hear?.(boxes);
    useRender(0, 1);
    const count = sent.length;
    hear?.([{ seat: 0, x: 8, w: 90, h: 44 }]);
    useRender(0, 1);
    expect(sent).toHaveLength(count);
  });
});
