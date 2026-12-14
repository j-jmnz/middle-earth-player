// An avatar never turns, so its exhaust and ready are a fade that keeps the turn's motion, sound and clock (docs/plans/avatar-table-view.md, Attachments, shadow cards and
// tokens; docs/design-system-table.md, Sound): the layout marks the avatar `faded`, motion.ts gives its change a quarter turn that is not drawn as one, and the cue is the card's.
import { describe, expect, it } from "vitest";

import type { CardSlot, TableLayout } from "../layout/layout.ts";
import { avatarSlot, pieceOf } from "../layout/avatar-rows.ts";
import { asCard } from "../canvas/avatars/avatar-ghost.ts";
import { motionCues } from "./motion-sounds.ts";
import { motionsBetween, slotRotation } from "./motion.ts";
import { lookAtTurn, lookOf } from "../canvas/avatars/avatar-geometry.ts";
import { turnOnly } from "./pose.ts";

const base = (over: Partial<CardSlot>): CardSlot => ({ x: 10, y: 10, w: 50, h: 50, id: "a", code: "a", zone: "play", kind: "card", exhausted: false, faceDown: false, landscape: false, resources: 0, damage: 0, progress: 0, tilt: 0, count: 0, committed: false, ...over });
const piece = pieceOf({ kind: "ally", stats: 3 }, { strip: "full", unit: 50 }, 1);
const avatar = (exhausted: boolean, over: Partial<CardSlot> = {}): CardSlot => avatarSlot(base({ exhausted, ...over }), piece);
const layout = (...slots: CardSlot[]): TableLayout => ({ width: 800, height: 400, card: { w: 50, h: 70 }, zones: {} as TableLayout["zones"], piles: {} as TableLayout["piles"], slots, marks: [], attacker: null });

describe("an avatar that exhausts or readies", () => {
  it("is marked faded and never turned, exhausted or not", () => {
    expect(avatar(true).faded).toBe("exhausted");
    expect(avatar(true).exhausted).toBe(false);
    expect(avatar(false).faded).toBeUndefined();
    expect(slotRotation(avatar(true))).toBe(0);
  });

  it("moves as the quarter turn does and sounds the exhaust and the ready cue on its clock", () => {
    const ready = layout(avatar(false));
    const spent = layout(avatar(true));
    const exhaust = motionsBetween(ready, spent, () => "play").motions.get("a");
    const refresh = motionsBetween(spent, ready, () => "play").motions.get("a");
    expect(exhaust && turnOnly(exhaust)).toBe(true);
    expect(refresh && turnOnly(refresh)).toBe(true);
    expect(motionCues(new Map([["a", exhaust!]]), [], spent.slots, new Set(["a"]), false)).toEqual([{ at: 0, slot: "card.exhaust" }]);
    expect(motionCues(new Map([["a", refresh!]]), [], ready.slots, new Set(["a"]), false)).toEqual([{ at: 0, slot: "card.ready" }]);
  });

  it("fades from exhausted to unconscious with the exhaust cue, a half turn after the quarter turn", () => {
    const spent = layout(avatar(true));
    const out = layout(avatar(false, { unconscious: true }));
    expect(out.slots[0]?.faded).toBe("unconscious");
    const motion = motionsBetween(spent, out, () => "play").motions.get("a");
    expect(motion && turnOnly(motion)).toBe(true);
    expect([motion?.fromRot, motion?.toRot]).toEqual([Math.PI / 2, Math.PI]);
    expect(motionCues(new Map([["a", motion!]]), [], out.slots, new Set(["a"]), false)).toEqual([{ at: 0, slot: "card.exhaust" }]);
  });

  it("carries the fade when it also moves (committed to the quest lifts it)", () => {
    const ready = layout(avatar(false));
    const lifted = layout({ ...avatar(true), y: 0 });
    const motion = motionsBetween(ready, lifted, () => "play").motions.get("a");
    expect(motion && turnOnly(motion)).toBe(false);
    expect(motion?.fromRot).not.toBe(motion?.toRot);
    expect(lookAtTurn(motion!.fromRot)).toBe("ready");
    expect(lookOf({ exhausted: true, unconscious: false })).toBe("exhausted");
  });

  it("reads the look a hand card's slight fan, a quarter turn and a half turn start from", () => {
    expect([0.1, Math.PI / 2, Math.PI, 0].map(lookAtTurn)).toEqual(["ready", "exhausted", "unconscious", "ready"]);
  });

  it("makes no motion when its state did not change", () => {
    const same = motionsBetween(layout(avatar(true)), layout(avatar(true)), () => "play").motions.get("a");
    expect(same && turnOnly(same)).toBe(false);
  });

  it("is a plain card when it leaves play or is revealed (the ghost and the large copy are cards centred on its box)", () => {
    const card = asCard(avatar(true), { w: 50, h: 70 });
    expect(card.frame).toBeUndefined();
    expect(card.faded).toBeUndefined();
    expect(card.x + card.w / 2).toBeCloseTo(avatar(true).x + avatar(true).w / 2);
    expect(card.y + card.h / 2).toBeCloseTo(avatar(true).y + avatar(true).h / 2);
  });
});
