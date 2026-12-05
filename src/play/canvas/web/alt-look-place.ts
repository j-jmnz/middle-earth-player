// What the Alt look shows and where it stands (docs/design-system-table.md, Pointer and keys; web/alt-look-events.ts decides when, web/alt-look-layer.tsx draws it). Pure, so a test reads
// every number: the card a pointer is on, the size the card is drawn at, and the rectangle it stands in across the middle of the block from the pointer. Nothing here sends an intent.
import type { CardSlot, Rect } from "../../layout/layout.ts";
import type { Context } from "./hand-pointer.ts";

/** The gap between the card shown and the look beside it, in points at the table's UI scale 1. */
export const ALT_LOOK_GAP = 12;

/** The room the look keeps to the edge of the table's block, in points at the table's UI scale 1. */
export const ALT_LOOK_MARGIN = 8;

// The look's height as a share of the block's, and its width as a share of the block's (a sideways card is the wider one): it stays a reference beside the cards the player compares, not
// the preview's size. The lower limits keep a small block's look readable; the block's own size is the upper one.
const HEIGHT_SHARE = 0.6;
const WIDTH_SHARE = 0.45;
const MIN_HEIGHT = 160;
const MIN_WIDTH = 120;
// Width over height of a printed card.
const CARD_ASPECT = 0.705;

/**
 * The card a right click would show large, for the look: the target `contextTarget` gave (`underPointer`, web/hand-pointer.ts). A pile, which a right click opens as a list,
 * and a facedown card that is not the cover of a location (a prisoner, a Reanimated Dead, whose preview is words on paper) show nothing. The look draws the card from the
 * slot that holds it, so a card with no face-up slot in `slots` shows nothing either.
 */
export function altLookTarget(target: Context, slots: readonly CardSlot[]): CardSlot | null {
  if (target.kind !== "preview") return null;
  return slots.find((candidate) => candidate.id === target.id && !candidate.faceDown && candidate.kind !== "pile") ?? null;
}

/**
 * The size the look is drawn at in the block `bounds` at the UI scale `s`: 60 % of the block's height (45 % of its width for a sideways card's width), the card's shape, never
 * under 160 by 120 points at scale 1 and never taller than the block. `landscape` is a card printed sideways.
 */
export function altLookSize(bounds: Rect, landscape: boolean, s: number): { w: number; h: number } {
  const maxH = Math.min(bounds.h, Math.max(MIN_HEIGHT * s, bounds.h * HEIGHT_SHARE));
  const maxW = Math.min(bounds.w, Math.max(MIN_WIDTH * s, bounds.w * WIDTH_SHARE));
  if (landscape) {
    const h = Math.min(maxH, maxW * CARD_ASPECT);
    return { w: h / CARD_ASPECT, h };
  }
  const h = Math.min(maxH, maxW / CARD_ASPECT);
  return { w: h * CARD_ASPECT, h };
}

type Place = { anchor: Rect; pointer: { x: number; y: number }; bounds: Rect; size: { w: number; h: number }; gap: number; margin: number };

const clamp = (value: number, lo: number, hi: number) => Math.min(Math.max(value, lo), Math.max(lo, hi));

/** Whether the pointer is in the left half of the bounds: the look stands in the other half, so it changes sides once, at the bounds' middle. */
export const inLeftHalf = (bounds: Rect, pointer: { x: number }): boolean => pointer.x < bounds.x + bounds.w / 2;

/**
 * Where the look stands, in the block `bounds` (the table's block less the command column): in the half the pointer is not in (the right half for a pointer in the left half,
 * and the reverse), so it is never under the pointer and changes sides once, at the bounds' middle. It stands next to the card it shows when that card ends inside its half,
 * else against the half's outer edge; level with the card's middle and `margin` inside the bounds. Shrunk, in its own shape, only when the half has no room for its full width.
 */
export function altLookPlace(a: Place): Rect {
  const { anchor, bounds, gap, margin } = a;
  const inner: Rect = { x: bounds.x + margin, y: bounds.y + margin, w: Math.max(0, bounds.w - 2 * margin), h: Math.max(0, bounds.h - 2 * margin) };
  const middle = bounds.x + bounds.w / 2;
  const toRight = inLeftHalf(bounds, a.pointer);
  const from = toRight ? middle : inner.x;
  const to = toRight ? inner.x + inner.w : middle;
  const room = Math.max(0, to - from);
  const scale = Math.min(1, room / a.size.w, inner.h / a.size.h);
  const w = a.size.w * scale;
  const h = a.size.h * scale;
  // Next to the card, on the side of it that faces the half it is in, but never short of the half's inner edge (the bounds' middle) nor past its outer edge.
  const next = toRight ? anchor.x + anchor.w + gap : anchor.x - gap - w;
  const x = clamp(next, from, to - w);
  const y = clamp(anchor.y + anchor.h / 2 - h / 2, inner.y, inner.y + inner.h - h);
  return { x, y, w, h };
}
