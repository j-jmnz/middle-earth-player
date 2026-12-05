// What the Alt look shows and where it stands (docs/design-system-table.md, Pointer and keys; peek-events.ts decides when, peek-layer.tsx draws it). Pure, so a test reads
// every number: the card a pointer is on, the size the card is drawn at, and the rectangle it stands in beside the card it shows. Nothing here sends an intent.
import { previewSideSize } from "../../cards/preview-size.ts";
import type { CardSlot, Rect } from "../../layout/layout.ts";
import { contextTarget } from "./hand-pointer.ts";

/** The gap between the card shown and the look beside it, in points at the table's UI scale 1. */
export const PEEK_GAP = 12;

/** The room the look keeps to the edge of the table's block, in points at the table's UI scale 1. */
export const PEEK_MARGIN = 8;

// The smallest share of its full size the look is shrunk to so that it stands beside the card; under it the look covers the card's row instead.
const SHRINK_FLOOR = 0.6;

/**
 * The card a right click would show large, for the look: the risen hand card under the pointer (`risen`, an id), else the slot's own card. A pile, which a right click
 * opens as a list, and a facedown card that is not the cover of a location (a prisoner, a Reanimated Dead, whose preview is words on paper) show nothing. The look draws
 * the card from the slot that holds it, so a card with no slot in `slots` shows nothing either.
 */
export function peekTarget(risen: string | undefined, slot: CardSlot | undefined, slots: readonly CardSlot[]): CardSlot | null {
  const target = contextTarget(risen, slot);
  if (target.kind !== "preview") return null;
  if (risen === undefined && slot !== undefined && slot.faceDown && slot.opens === undefined) return null;
  return slots.find((candidate) => candidate.id === target.id && !candidate.faceDown && candidate.kind !== "pile") ?? null;
}

/** The card as large as the preview draws it beside the table (preview-size.ts), in the block `bounds` at the UI scale `s`; `landscape` is a card printed sideways. */
export function peekSize(bounds: Rect, landscape: boolean, s: number): { w: number; h: number } {
  const size = previewSideSize(bounds.w, bounds.h, landscape, s);
  return { w: size.width, h: size.height };
}

type Place = { anchor: Rect; pointer: { x: number; y: number }; bounds: Rect; size: { w: number; h: number }; gap: number; margin: number };

const clamp = (value: number, lo: number, hi: number) => Math.min(Math.max(value, lo), Math.max(lo, hi));
const holds = (rect: Rect, point: { x: number; y: number }) => point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;

/**
 * Where the look stands: beside the card it shows, on the side away from the dock (the left, the dock is at the right) when it fits inside the block, else on the other
 * side; a card with no room at full size at either side gets the larger side's room, shrunk to it (never under 60 % of its size); with less than that it stands over the
 * block's half the pointer is not in. Level with the card's middle and held inside the block. The pointer is never under it when a place without it exists.
 */
export function peekPlace(a: Place): Rect {
  const { anchor, pointer, bounds, gap, margin } = a;
  const inner: Rect = { x: bounds.x + margin, y: bounds.y + margin, w: Math.max(0, bounds.w - 2 * margin), h: Math.max(0, bounds.h - 2 * margin) };
  const right = inner.x + inner.w;
  const beside = (w: number, h: number): Rect[] => {
    const y = clamp(anchor.y + anchor.h / 2 - h / 2, inner.y, inner.y + inner.h - h);
    return [
      { x: anchor.x - gap - w, y, w, h },
      { x: anchor.x + anchor.w + gap, y, w, h },
    ];
  };
  const fits = (rect: Rect) => rect.x >= inner.x && rect.x + rect.w <= right;
  const full = beside(a.size.w, a.size.h).find(fits);
  if (full) return full;
  const roomLeft = anchor.x - gap - inner.x;
  const roomRight = right - (anchor.x + anchor.w + gap);
  const room = Math.max(roomLeft, roomRight);
  if (room >= a.size.w * SHRINK_FLOOR) {
    const scale = room / a.size.w;
    const w = room;
    const h = a.size.h * scale;
    const [left, other] = beside(w, h);
    return roomLeft >= roomRight ? (left as Rect) : (other as Rect);
  }
  // No room beside the card: over the half of the block the pointer is not in, level with the card.
  const y = clamp(anchor.y + anchor.h / 2 - a.size.h / 2, inner.y, inner.y + inner.h - a.size.h);
  const atLeft: Rect = { x: inner.x, y, w: a.size.w, h: a.size.h };
  const atRight: Rect = { x: right - a.size.w, y, w: a.size.w, h: a.size.h };
  const preferred = pointer.x > inner.x + inner.w / 2 ? atLeft : atRight;
  const other = preferred === atLeft ? atRight : atLeft;
  return holds(preferred, pointer) && !holds(other, pointer) ? other : preferred;
}
