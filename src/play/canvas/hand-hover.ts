// The mouse's way into the hand (docs/design-system-table.md, Pointer and keys; the web and desktop build only, hand-gestures.canvaskit.ts): a pointer resting over the
// hand raises and spreads it as the press-and-hold scrub does, and lifts the card under it; the wheel steps the lifted card. Pure geometry on the scrub's own
// (hand-scrub.ts); nothing here sends an intent or plays a haptic.
import type { CardSlot, Rect } from "../layout/layout.ts";
import { contains, hitSlot } from "../layout/hits.ts";
import { cardAt, SCRUB_SLOP, type Spread, type SpreadSlot } from "./hand-scrub.ts";
import { SHAPE } from "../../ui/motion-tokens.ts";

/**
 * The rectangle the lifted copy of card `index` is drawn in once it has risen: the spread's slot grown by `room.lift` from its foot, the foot raised as
 * scrub-pose.ts raises it, and held inside the room the way an end card is moved in.
 */
export function liftedRect(spread: Spread, index: number): Rect | null {
  const slot = spread.slots[index];
  if (!slot) return null;
  const { room } = spread;
  const w = slot.w * room.lift;
  const h = slot.h * room.lift;
  const rise = Math.min(slot.h * SHAPE.scrubLiftRise, Math.max(0, slot.y + slot.h - h - room.top));
  const centre = Math.min(Math.max(slot.x + slot.w / 2, room.left + w / 2), Math.max(room.left + w / 2, room.right - w / 2));
  return { x: centre - w / 2, y: slot.y + slot.h - rise - h, w, h };
}

// Whether a point is on a spread card as it is drawn: the point turned back about the card's center by its fan tilt, against its rectangle grown by `grow`.
function onFanned(slot: SpreadSlot, x: number, y: number, grow: number): boolean {
  const cx = slot.x + slot.w / 2;
  const cy = slot.y + slot.h / 2;
  const cos = Math.cos(slot.tilt);
  const sin = Math.sin(slot.tilt);
  const at = { x: cx + (x - cx) * cos + (y - cy) * sin, y: cy - (x - cx) * sin + (y - cy) * cos };
  return contains(grown(slot, grow), at.x, at.y);
}

const grown = (rect: Rect, by: number): Rect => ({ x: rect.x - by, y: rect.y - by, w: rect.w + 2 * by, h: rect.h + 2 * by });

/**
 * The card a pointer is on in the risen hand as it is drawn, or -1 when the pointer is on none: on the lifted card's rectangle (the card `lifted`, which stands
 * above the others and keeps the pointer while it is on it), else on the topmost spread card there, the whole card as it is drawn (above the hand's zone too) and,
 * below the zone's top, a gap's half either side and down to the foot of the hand's strip, else on the strip itself (the resting hand: the nearest center), where
 * the hand opened. A click, a right click and the Alt look take this card.
 */
export function risenCardAt(spread: Spread, x: number, y: number, lifted: number): number {
  const rect = lifted >= 0 ? liftedRect(spread, lifted) : null;
  if (rect && contains(rect, x, y)) return lifted;
  const slack = ((spread.slots[1]?.x ?? 0) - (spread.slots[0]?.x ?? 0) - (spread.slots[0]?.w ?? 0)) / 2;
  const foot = spread.strip.y + spread.strip.h;
  for (let index = spread.slots.length - 1; index >= 0; index -= 1) {
    const slot = spread.slots[index];
    if (!slot) continue;
    const half = Math.max(0, slack);
    const column = { x: slot.x - half, y: slot.y, w: slot.w + 2 * half, h: Math.max(slot.h, foot - slot.y) };
    if (onFanned(slot, x, y, 0) || (y >= spread.strip.y && contains(column, x, y))) return index;
  }
  return spread.ids.length > 0 && contains(spread.strip, x, y) ? cardAt(spread, x) : -1;
}

/** How far around a risen card an open hand still holds, in pt at Medium; the layout's UI scale multiplies it. */
export const HOLD_MARGIN = 12;

/**
 * Whether a pointer on no risen card is still close enough to one to hold the open hand: within `HOLD_MARGIN` of the lifted card or of a spread card as drawn. The
 * lift stays where it is there, and a click there is the table's.
 */
export function nearRisenCard(spread: Spread, x: number, y: number, lifted: number, scale = 1): boolean {
  const margin = HOLD_MARGIN * scale;
  const rect = lifted >= 0 ? liftedRect(spread, lifted) : null;
  return (rect !== null && contains(grown(rect, margin), x, y)) || spread.slots.some((slot) => onFanned(slot, x, y, margin));
}

/** Whether a point is on risen card `card` as it is drawn: the lifted card's rectangle when it is the card `lifted`, else its turned spread card. */
export function onRisenCard(spread: Spread, card: number, lifted: number, x: number, y: number): boolean {
  const slot = spread.slots[card];
  if (card !== lifted) return slot !== undefined && onFanned(slot, x, y, 0);
  const rect = liftedRect(spread, card);
  return rect !== null && contains(rect, x, y);
}

/**
 * The area a wheel step leaves behind, or null: the lifted card's rectangle and its margin, when the pointer is on it as the wheel moves the lift off it. The card
 * stepped to stands beside it, so the still pointer would else be on nothing; the hand holds while the pointer stays in the area.
 */
export function steppedFrom(spread: Spread, x: number, y: number, lifted: number, scale = 1): Rect | null {
  const rect = liftedRect(spread, lifted);
  if (!rect) return null;
  const held = grown(rect, HOLD_MARGIN * scale);
  return contains(held, x, y) ? held : null;
}

/**
 * The resting hand card under a pointer, as an index of the spread's cards, or -1: the hand card it is on, else (the strip between cards, cut to the resting
 * hand's width) the one whose center is nearest. Another zone's card on top of the strip is not the hand.
 */
export function restingCardAt(spread: Spread, slots: readonly CardSlot[], x: number, y: number): number {
  const hit = hitSlot(slots, x, y);
  const slot = hit >= 0 ? slots[hit] : undefined;
  if (slot) return slot.zone === "hand" && slot.kind === "card" ? spread.ids.indexOf(slot.id) : -1;
  if (spread.ids.length === 0 || !contains(spread.strip, x, y)) return -1;
  let best = -1;
  let gap = Infinity;
  for (const card of slots) {
    if (card.zone !== "hand" || card.kind !== "card") continue;
    const away = Math.abs(card.x + card.w / 2 - x);
    if (away < gap) {
      gap = away;
      best = spread.ids.indexOf(card.id);
    }
  }
  return best;
}

/**
 * The card the pointer lifts, or -1 for none. A hand that is not open opens only for a pointer on a resting hand card or on the strip between cards, and lifts that
 * resting card (`restingCardAt`). On an open hand it is the drawn card under the pointer (`risenCardAt`): the lifted card keeps the pointer
 * while it is on it, so a few pixels do not pass the lift to a neighbour, and the card under the pointer is lifted once it leaves.
 */
export function hoverCard(spread: Spread, slots: readonly CardSlot[], x: number, y: number, open: boolean, lifted = -1): number {
  if (open) return risenCardAt(spread, x, y, lifted);
  return restingCardAt(spread, slots, x, y);
}

// Where on a resting hand card a press is sure to land on that card: the top of its visible part, the card's own middle first. A later card of the fan covers
// up to half of the one under it, so the card's center can belong to its neighbour.
const GRAB_X = [0.5, 0.3, 0.7, 0.15, 0.85];
const GRAB_Y = [0.12, 0.2, 0.3, 0.45];

/** How far below the grab point the drag's first move goes: the phone's drag starts counting from where it has gone past the slop (`SCRUB_SLOP`, 6 pt), so that point is on the card too. */
export const GRAB_STEP = SCRUB_SLOP + 2;

/**
 * The point on the resting card `id` (the hand's layout, with the phone's own hit test) where a press, and the step of `GRAB_STEP` below it, pick that card, or null when no
 * point of it is free: the place the phone's drag is handed to start from when a press began on the risen hand's copy of the card.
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
