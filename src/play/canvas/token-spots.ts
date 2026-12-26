// Where the token art sits on a card's upright rectangle (resources bottom left, damage top right, progress bottom right), shared
// by the tokens on the canvas (canvas/pieces.native.tsx) and the pop and floating number that mark their change (token-fx.native.tsx).
import type { Rect } from "../layout/layout.ts";
import type { TokenKind } from "../motion/token-deltas.ts";

/** The token art's size in points at Medium; the canvas draws it times the UI scale (ui-scale.ts). */
export const TOKEN = 18;

/**
 * The center of a card's token of this kind at the UI scale `s`; `rect` is the card on screen, so an exhausted card's tokens stay upright. `room` is the width the
 * next cards leave visible at the damage token (the slot's `tokenRoom`, layout/token-room.ts): the token stands at its right end.
 */
export function tokenSpot(rect: Rect, token: TokenKind, s = 1, room?: number): { cx: number; cy: number } {
  const { x, y, w, h } = rect;
  const half = (TOKEN / 2 + 1) * s;
  if (token === "resources") return { cx: x + half, cy: y + h - half };
  if (token === "damage") return { cx: x + (room ?? w) - half, cy: y + half };
  return { cx: x + w - half, cy: y + h - half };
}

/** How far the damage token reaches in from a card's top-right corner (its left edge, from the right edge), so a line of the name keeps clear of it. */
export function damageReach(s = 1): number {
  const spot = tokenSpot({ x: 0, y: 0, w: 0, h: 0 }, "damage", s);
  return -spot.cx + (TOKEN / 2) * s;
}

// A sphere token at Medium (pieces.native.tsx, `TokenArt`): the disc's radius and its centre's offset down and left of the token's centre,
// the glyph's size, how far up and right of the disc's centre the count pill stands, the pill's height (never less, since its digits keep the text floor), least width and side padding.
const DISC_R = 6.5;
const DISC_SHIFT = 2;
const GLYPH = 8;
const PILL_SHIFT = 6.3;
const PILL_H = 10;
const PILL_MIN = 10;
const PILL_PAD = 2.5;

/**
 * Where a sphere token's parts stand (docs/design-system-table.md, Tokens and effects): a flat disc a little down and left of the token's
 * centre (`cx`, `cy`), the glyph centred on it, and the count's pill on the disc's upper-right rim, `width` its text's width. The pill
 * never runs past the token's own room, `TOKEN` + 1 from the card's left edge and `TOKEN` + 2 from its foot, which the effect pills and
 * the foot pills keep clear (badge-room.ts): a wide count slides left over the disc instead.
 */
export function sphereTokenParts(cx: number, cy: number, width: number, s = 1): { disc: { cx: number; cy: number; r: number }; glyph: { x: number; y: number; size: number }; pill: { x: number; y: number; w: number; h: number } } {
  const disc = { cx: cx - DISC_SHIFT * s, cy: cy + DISC_SHIFT * s, r: DISC_R * s };
  const size = GLYPH * s;
  const w = Math.max(PILL_MIN * s, width + 2 * PILL_PAD * s);
  const h = Math.max(PILL_H, PILL_H * s);
  // The room's right edge and top, from the token's centre (tokenSpot: the centre stands TOKEN / 2 + 1 in from the edge and the foot).
  const right = cx + (TOKEN / 2) * s;
  const top = cy - (TOKEN / 2 + 1) * s;
  const pcx = Math.min(disc.cx + PILL_SHIFT * s, right - w / 2);
  const pcy = Math.max(disc.cy - PILL_SHIFT * s, top + h / 2);
  return { disc, glyph: { x: disc.cx - size / 2, y: disc.cy - size / 2, size }, pill: { x: pcx - w / 2, y: pcy - h / 2, w, h } };
}
