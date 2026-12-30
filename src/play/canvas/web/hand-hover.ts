// The mouse's way into the hand (docs/design-system-table.md, Pointer and keys; the web and desktop build only, hand-gestures.canvaskit.ts): the hand stays where it
// rests, the card under the pointer lifts in place, and the wheel steps the lifted card. Pure geometry on the table's own layout; nothing here sends an intent or
// plays a haptic.
import type { CardSlot, Rect, TableLayout } from "../../layout/layout.ts";
import { contains, hitSlot } from "../../layout/hits.ts";
import { SCRUB_SLOP } from "../hand-scrub.ts";

// A lifted card keeps this far above the bottom edge and from the canvas's sides and top, rises at least `RISE` (so a hand that rests whole still shows the lift), and
// keeps the pointer this far into the next card's slice. Medium's points; the layout's UI scale multiplies them.
const FOOT = 6;
const EDGE = 8;
export const RISE = 24;
const HYSTERESIS = 3;

/**
 * The hand as the mouse reads it: the layout's slots, the hand cards' ids in hand order, where each stands lifted, the hand's zone, the strip between the resting
 * cards (the zone cut to the resting hand's width) and the hysteresis at a slice's border.
 */
export type MouseHand = { slots: readonly CardSlot[]; ids: readonly string[]; places: readonly Rect[]; zone: Rect; strip: Rect; slack: number };

/**
 * Where a hand card stands lifted: straight up from its resting place, upright and at its own size, at least `RISE` higher and its whole face above the bottom edge
 * (`canvas.bottom` is the bottom inset), held inside the canvas.
 */
export function liftedPlace(slot: Rect, canvas: { width: number; height: number; bottom: number }, scale = 1): Rect {
  const edge = EDGE * scale;
  const y = Math.max(edge, Math.min(slot.y - RISE * scale, canvas.height - canvas.bottom - FOOT * scale - slot.h));
  const x = Math.min(Math.max(slot.x, edge), Math.max(edge, canvas.width - edge - slot.w));
  return { x, y, w: slot.w, h: slot.h };
}

/**
 * Whether hand card `index` of `count` is the one the table raised to be played: it is off its place in the resting fan (layout.ts), with no tilt away from the
 * middle, and, for the middle card, off the zone's top.
 */
export function raisedCard(slot: CardSlot, index: number, count: number, zone: Rect): boolean {
  return index * 2 === count - 1 ? Math.abs(slot.y - zone.y) > 0.5 : slot.tilt === 0;
}

/** The mouse's hand for a layout on a canvas. */
export function mouseHand(layout: Pick<TableLayout, "slots" | "zones" | "scale">, canvas: { width: number; height: number; bottom: number }): MouseHand {
  const scale = layout.scale ?? 1;
  const cards = layout.slots.filter((slot) => slot.zone === "hand" && slot.kind === "card");
  const zone = layout.zones.hand;
  const left = cards.length > 0 ? Math.min(...cards.map((slot) => slot.x)) : zone.x;
  const right = cards.length > 0 ? Math.max(...cards.map((slot) => slot.x + slot.w)) : zone.x;
  return {
    slots: layout.slots,
    ids: cards.map((slot) => slot.id),
    // The raised card stays where the table put it.
    places: cards.map((slot, index) => (raisedCard(slot, index, cards.length, zone) ? { x: slot.x, y: slot.y, w: slot.w, h: slot.h } : liftedPlace(slot, canvas, scale))),
    zone,
    strip: { ...zone, x: left, w: right - left },
    slack: HYSTERESIS * scale,
  };
}

/**
 * The resting hand card under a point, as an index of the hand's cards, or -1: the hand card it is on as drawn at rest, else (the strip between cards) the one whose
 * center is nearest. Another zone's card on top of the strip is not the hand.
 */
export function restingCardAt(hand: MouseHand, x: number, y: number): number {
  const hit = hitSlot(hand.slots, x, y);
  const slot = hit >= 0 ? hand.slots[hit] : undefined;
  if (slot) return slot.zone === "hand" && slot.kind === "card" ? hand.ids.indexOf(slot.id) : -1;
  if (!contains(hand.strip, x, y)) return -1;
  let best = -1;
  let gap = Infinity;
  for (const card of hand.slots) {
    if (card.zone !== "hand" || card.kind !== "card") continue;
    const away = Math.abs(card.x + card.w / 2 - x);
    if (away < gap) {
      gap = away;
      best = hand.ids.indexOf(card.id);
    }
  }
  return best;
}

/**
 * The card a pointer is on while card `lifted` is up (-1 for none), or -1. In the hand's zone the resting hand decides (`restingCardAt`), so a card's click area
 * stays where it rests; the lifted card keeps the pointer a few points (`slack`) into the next card's slice. Above the zone only the lifted card's own rectangle
 * counts, before a resting card that reaches up there (a turned corner, the card the table raised).
 */
export function hoverCard(hand: MouseHand, x: number, y: number, lifted = -1): number {
  const place = hand.places[lifted];
  const onPlace = place !== undefined && contains(place, x, y);
  if (y < hand.zone.y && onPlace) return lifted;
  const resting = restingCardAt(hand, x, y);
  if (resting < 0) return onPlace ? lifted : -1;
  if (place !== undefined && resting !== lifted && (restingCardAt(hand, x - hand.slack, y) === lifted || restingCardAt(hand, x + hand.slack, y) === lifted)) return lifted;
  return resting;
}

/**
 * What a wheel or key step leaves behind: the lifted rectangle of the card stepped from and the resting card under the still pointer, or null when the pointer was
 * on neither. The card stepped to stays lifted while the pointer is there.
 */
export type Stepped = { area: Rect | null; under: number };

export function steppedFrom(hand: MouseHand, x: number, y: number, lifted: number): Stepped | null {
  const place = hand.places[lifted];
  const area = place !== undefined && contains(place, x, y) ? place : null;
  const under = restingCardAt(hand, x, y);
  return area === null && under < 0 ? null : { area, under };
}

/** Whether a step still holds at a point: the pointer is on the same resting card as then, or still in the rectangle stepped from and on no other card's slice. */
export function stepHolds(step: Stepped, hand: MouseHand, x: number, y: number): boolean {
  const resting = restingCardAt(hand, x, y);
  if (resting >= 0) return resting === step.under;
  return step.area !== null && contains(step.area, x, y);
}

/**
 * The step a still pointer keeps when a key moves the lifted card itself along the hand, over the hand in its new order: the one it had while that holds, else one from the
 * place the card was lifted at (`was`). So the card moved stays the one lifted, as the card stepped to does.
 */
export function movedStep(step: Stepped | null, hand: MouseHand, at: { x: number; y: number } | null, was: number): Stepped | null {
  if (!at) return null;
  return step !== null && stepHolds(step, hand, at.x, at.y) ? step : steppedFrom(hand, at.x, at.y, was);
}

/** The card a pointer acts on: the stepped-to card while the step holds, else `hoverCard`. The hover, a click, a right click, the cursor and the Alt look read it. */
export function pointedCard(hand: MouseHand, step: Stepped | null, x: number, y: number, lifted: number): number {
  return lifted >= 0 && step !== null && stepHolds(step, hand, x, y) ? lifted : hoverCard(hand, x, y, lifted);
}

/** Whether a point is on card `card` as drawn, or in its place in the resting hand: a press that slips there is still its click. */
export function onHandCard(hand: MouseHand, card: number, lifted: number, x: number, y: number): boolean {
  const place = hand.places[card];
  return (card === lifted && place !== undefined && contains(place, x, y)) || restingCardAt(hand, x, y) === card;
}

// Where on a resting hand card a press is sure to land on that card: the top of its visible part, the card's own middle first. A later card of the fan covers
// up to half of the one under it, so the card's center can belong to its neighbour.
const GRAB_X = [0.5, 0.3, 0.7, 0.15, 0.85];
const GRAB_Y = [0.12, 0.2, 0.3, 0.45];

/** How far below the grab point the drag's first move goes: the phone's drag starts counting from where it has gone past the slop (`SCRUB_SLOP`, 6 pt), so that point is on the card too. */
export const GRAB_STEP = SCRUB_SLOP + 2;

/**
 * The point on the resting card `id` (the hand's layout, with the phone's own hit test) where a press, and the step of `GRAB_STEP` below it, pick that card, or null when no
 * point of it is free: the place the phone's drag is handed to start from when a press began on the lifted card.
 */
export function grabPoint(slots: readonly CardSlot[], id: string): { x: number; y: number } | null {
  const slot = slots.find((candidate) => candidate.id === id && candidate.kind === "card");
  if (!slot) return null;
  for (const fy of GRAB_Y) {
    for (const fx of GRAB_X) {
      const x = slot.x + slot.w * fx;
      const y = slot.y + slot.h * fy;
      if (slots[hitSlot(slots, x, y)]?.id === id && slots[hitSlot(slots, x, y + GRAB_STEP)]?.id === id) return { x, y };
    }
  }
  return null;
}

/** A wheel step is this much `deltaY` in pixels; a mouse notch is at least that, so it is one card, and a trackpad's smaller deltas add up to one (`wheelAdvance`). */
export const WHEEL_STEP = 60;

// `deltaMode` 1 is lines and 2 is pages (WheelEvent); a line is about 16 px and a page one step.
const LINE = 16;

/** What a wheel event adds to the running total, in pixels. */
export function wheelPixels(deltaY: number, deltaMode: number): number {
  if (deltaMode === 1) return deltaY * LINE;
  if (deltaMode === 2) return Math.sign(deltaY) * WHEEL_STEP;
  return deltaY;
}

/** The whole steps in a running total of pixels (a wheel turned down is positive: toward the hand's right) and what is left of it. */
export function wheelSteps(total: number): { steps: number; rest: number } {
  const steps = Math.trunc(total / WHEEL_STEP);
  return { steps, rest: total - steps * WHEEL_STEP };
}

/**
 * What a wheel event does to the hand: a mouse notch (a delta of at least one step, or a line or page delta) is exactly one step and clears what was left, so
 * a notch's remainder never makes the next one two; only a trackpad's smaller deltas add up.
 */
export function wheelAdvance(rest: number, delta: number, deltaMode: number): { steps: number; rest: number } {
  const pixels = wheelPixels(delta, deltaMode);
  if (deltaMode !== 0 || Math.abs(pixels) >= WHEEL_STEP) return { steps: Math.sign(pixels), rest: 0 };
  return wheelSteps(rest + pixels);
}

/** The card `steps` along from `index`, kept inside the hand; the hand's first card when none is lifted. */
export function stepCard(index: number, count: number, steps: number): number {
  if (count <= 0) return -1;
  if (index < 0) return 0;
  return Math.min(count - 1, Math.max(0, index + steps));
}
