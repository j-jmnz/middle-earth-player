// The mouse's hand decisions on the web and the desktop, pure so a test reads each one (docs/design-system-table.md, Pointer and keys; hand-gestures.canvaskit.ts runs them):
// what a pointer move does to the lift, which press holds the hover down, what a tap on a lifted card did to the table, when the pointer has left the canvas, where the
// lift goes when the hand's cards change, and what a right click opens. Nothing here sends an intent.
import { pointedCard, type MouseHand, type Stepped } from "./hand-hover.ts";
import { hitSlot } from "../../layout/hits.ts";
import type { CardSlot } from "../../layout/layout.ts";

/** How long a pointer may stay off the lifted card and the hand before the card lowers, in ms: a gesture threshold, not motion, so it stays out of motionScale (as SCRUB_HOLD_MS) and holds under reduced motion. */
export const GRACE_MS = 150;

export type HoverAct = "lift" | "grace" | "close" | "idle";

/**
 * What a pointer move does: on the hand (`next` is the card it lifts, -1 for none) that card lifts; off it a lifted card lowers after the grace; off the table's
 * canvas (a sheet, the command column, another page) it lowers at once.
 */
export function hoverAct(move: { onCanvas: boolean; next: number; open: boolean }): HoverAct {
  if (!move.onCanvas) return move.open ? "close" : "idle";
  if (move.next >= 0) return "lift";
  return move.open ? "grace" : "idle";
}

/**
 * Whether a left press holds the hover down until the pointer has left the hand: a press that is on no card while one is lifted, or on the resting hand with
 * none lifted. A click on a card holds nothing here: what the tap did decides (`afterTap`).
 */
export function holdsHover(press: { card: number; open: boolean; onHand: boolean }): boolean {
  return press.card < 0 && (press.open || press.onHand);
}

/**
 * What a click on the card `id` did, read from the hand's slots before and after the table answered it: `lowers` when the card is still in the hand and has moved
 * (the table raised it to be played, its sheet or its question is open), so the lift goes down and stays down until the pointer has left the hand; `stays` for
 * a pick inside the hand, a card that left the hand and a tap that changed nothing, where the next click is again on the hand.
 */
export function afterTap(before: readonly CardSlot[], after: readonly CardSlot[], id: string): "lowers" | "stays" {
  const was = before.find((slot) => slot.id === id && slot.zone === "hand" && slot.kind === "card");
  const now = after.find((slot) => slot.id === id && slot.zone === "hand" && slot.kind === "card");
  if (!was || !now) return "stays";
  return was.x !== now.x || was.y !== now.y || was.tilt !== now.tilt ? "lowers" : "stays";
}

/**
 * Whether a pointer event says the pointer has left the table's canvas for something drawn over it (a sheet that slid in under a stationary pointer, the command
 * column) or the window: the event is the canvas's `pointerout` and what it went to is no canvas.
 */
export function leavesCanvas(target: unknown, related: unknown, isCanvas: (node: unknown) => boolean): boolean {
  return isCanvas(target) && !isCanvas(related);
}

/**
 * Where the lift goes when the hand's cards change under a lifted card: on the same card (by id), else the nearest place the lifted one held, else none when the hand is
 * empty or nothing was lifted. `kept` is true when it is the same card: only its index moved, and it moves with no animation.
 */
export function liftAfter(before: readonly string[], index: number, after: readonly string[]): { index: number; kept: boolean } {
  if (index < 0 || after.length === 0) return { index: -1, kept: false };
  const id = before[index];
  const same = id === undefined ? -1 : after.indexOf(id);
  return same >= 0 ? { index: same, kept: true } : { index: Math.min(index, after.length - 1), kept: false };
}

/**
 * What the pointer says of a lifted card after the hand's cards changed under it (lift `index`, at `at`): the card to lift, -1 to lower after the grace, or null to
 * leave the lift as it is (a key's lift, nothing lifted, or a pointer whose place is not known).
 */
export function followHand(lift: { hand: MouseHand; at: { x: number; y: number } | null; index: number; keyed: boolean }): number | null {
  const { hand, at, index, keyed } = lift;
  return keyed || index < 0 || !at ? null : pointedCard(hand, null, at.x, at.y, index);
}

export type Context = { kind: "preview"; id: string } | { kind: "pile"; id: string } | { kind: "none" };

/**
 * What a right click on the table opens: the hand card the pointer is on (`lifted`, an id) while one is lifted, else a pile's list (a tap on the pile), else the
 * preview of what is under the pointer: a face-up, held or dead card the hold would open, or the location a facedown card lies under.
 */
export function contextTarget(lifted: string | undefined, slot: CardSlot | undefined): Context {
  if (lifted !== undefined) return { kind: "preview", id: lifted };
  if (!slot) return { kind: "none" };
  if (slot.kind === "pile") return { kind: "pile", id: slot.id };
  if (slot.faceDown && slot.opens !== undefined) return { kind: "preview", id: slot.opens };
  if (!slot.faceDown || slot.held || slot.dead) return { kind: "preview", id: slot.id };
  return { kind: "none" };
}

/** What is under the pointer at a table point, as a right click reads it: the hand card's index (-1 for none), the table slot under it and `contextTarget` of the two. */
export type Under = { card: number; slot: CardSlot | undefined; target: Context };

/**
 * The one place that answers "which card would a right click open here": the hand card the pointer is on while card `index` is lifted (`pointedCard`), else the
 * table's slot. The right click (web/hand-events.ts) and the Alt look (web/alt-look-events.ts) both read it.
 */
export function underPointer(hand: MouseHand, stepped: Stepped | null, x: number, y: number, index: number): Under {
  const card = index >= 0 ? pointedCard(hand, stepped, x, y, index) : -1;
  const slot = hand.slots[hitSlot(hand.slots, x, y)];
  return { card, slot, target: contextTarget(card >= 0 ? hand.ids[card] : undefined, slot) };
}
