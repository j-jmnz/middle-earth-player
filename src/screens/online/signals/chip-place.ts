// Where every name chip of the live signals stands (docs/design-system-table.md, Live signals): one placer for a Point at a card, a Point at a place, a look, a pick, a drag, a tag and the armed sign. A chip stands centred above or
// below what it names, or beside it, inside the canvas, and keeps clear of what it would cover: the cards (the piles too), the pile captions, the words the canvas draws in an empty zone, the room the prepared line holds, the rings of
// the other marks and the chips placed before it. It searches the boxes around the target (each side, slid along the edge and stepped away), nearest first, so a chip stands clear of every card, word and ring when any box within reach is, and otherwise at the nearest clear one. The box the placer returns is the box the chip is drawn in, at every UI scale; a label that does not fit one line takes two. A chip a player can tap has a 44 pt target: its test
// box is as tall as its target. Where no side is clear it gives up what it covers least (the rings, then the cards, then the words), and last it keeps the side it asked for, inside the canvas. Pure.
import type { Rect } from "../../../play/layout/layout";

/** The widest a chip is, in points at Medium. */
export const CHIP_W = 260;
/** A chip's height with one line, a line's height and the gap to what it names, in points at Medium. */
export const CHIP_H = 22;
export const CHIP_LINE = 15;
export const CHIP_GAP = 6;
/** The height of a target a player taps (docs/brief.md, Screens). */
export const TAP_H = 44;
/** The most lines a label takes. */
export const MAX_LINES = 2;

/** The advance of each printable ASCII character (space to tilde) in Barlow Semi Condensed SemiBold, in thousandths of an em (read from `assets/fonts/BarlowSemiCondensed-SemiBold.ttf`). */
const ADVANCE = [200, 302, 315, 642, 501, 802, 635, 153, 298, 298, 380, 465, 232, 364, 242, 417, 509, 313, 488, 478, 522, 478, 479, 440, 484, 480, 304, 266, 465, 465, 465, 456, 789, 552, 542, 533, 545, 513, 489, 537, 557, 243, 512, 549, 493, 627, 588, 544, 526, 521, 537, 513, 516, 557, 540, 771, 538, 528, 480, 366, 417, 366, 439, 457, 213, 478, 498, 477, 498, 484, 333, 490, 491, 235, 231, 478, 219, 747, 491, 490, 502, 502, 342, 446, 328, 489, 460, 677, 466, 446, 412, 334, 180, 334, 501] as const;
const ADVANCE_OTHER = 560;
/** The label's font size in points at Medium (`text-label`, tailwind.config.js). */
const FONT_PT = 13;
const PAD = 20;
/** Room over the measured text, so a platform's own rounding never wraps a one-line label. */
const SLACK = 6;
/** The longest name a label keeps when the whole label would not fit two lines. */
const NAME_MAX = 12;

const ORIGIN: Rect = { x: -1, y: -1, w: 0, h: 0 };
type Frame = { width: number; height: number };

const meets = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** The width of `label` in points at Medium, from the font's own advances. */
export function textWidth(label: string): number {
  let sum = 0;
  for (const ch of label) {
    const code = ch.codePointAt(0) ?? 0;
    sum += code >= 32 && code < 127 ? (ADVANCE[code - 32] ?? ADVANCE_OTHER) : ch === "…" ? 755 : ch === "’" ? 173 : ADVANCE_OTHER;
  }
  return (sum * FONT_PT) / 1000;
}

/** The size a chip with `label` is drawn at: the text's width and the padding, up to the cap; two lines at the cap when the label is wider. */
export function chipSize(label: string, s = 1): { w: number; h: number; lines: 1 | 2 } {
  const wanted = Math.ceil(textWidth(label) + PAD + SLACK) * s;
  if (wanted <= CHIP_W * s) return { w: wanted, h: CHIP_H * s, lines: 1 };
  return { w: CHIP_W * s, h: (CHIP_H + CHIP_LINE) * s, lines: 2 };
}

/** The label `make` gives for `name`, with the name cut to its first letters when the whole label would take more than two lines, so the place it names stays. */
export function fitName(name: string, make: (name: string) => string): string {
  const whole = make(name);
  const room = MAX_LINES * (CHIP_W - PAD - SLACK) * 0.9;
  if (textWidth(whole) <= room || name.length <= NAME_MAX) return whole;
  return make(`${name.slice(0, NAME_MAX).trimEnd()}…`);
}

/** What a chip asks the placer: its label and size, whether a player can tap it, the thing it names (a zero-size rect for a point) and the side it prefers. */
export type NearAsk = { label: string; rect: Rect; prefer: "above" | "below"; tappable?: boolean };
/** A sign at the canvas's right edge, as high as it can be kept clear of the cards, from `top` upward. */
export type EdgeAsk = { label: string; top: number };

export type Avoid = {
  /** Every card of the canvas, the piles too (but not the hand's closed cards, which the canvas does not show). */
  slots: readonly Rect[];
  /** The captions under the piles and the words of empty zones. */
  words: readonly Rect[];
  /** Room held for what stands over the canvas (the prepared line at its foot). */
  reserved: readonly Rect[];
};

export interface Placer {
  /** The rings other marks draw (a place's rect); a chip keeps clear of them. Set before the first `near`. */
  rings(rects: readonly Rect[]): void;
  /** The box for a chip beside what it names; remembered, so the next chip keeps clear of it. */
  near(ask: NearAsk): Rect;
  /** The box for a sign at the right edge; remembered. */
  edge(ask: EdgeAsk): Rect;
}

type Side = "above" | "below" | "right" | "left";
type Candidate = { box: Rect; cost: number };

/** How far past the touching spot a chip may stand from what it names, in steps, and the step's size in points at Medium. */
const AWAY_STEPS = 10;
const STEP = 6;
/** What a side other than the preferred one costs, in points at Medium: a chip beside its target stands tied to it, so a nearer side beats a far slide along the preferred one. */
const SIDE_COST = { above: 0, below: 10, right: 24, left: 24 } as const;

const within = (v: number, max: number): number => Math.min(Math.max(0, v), Math.max(0, max));

/**
 * Every box a chip of `size` can stand in around `rect`: on each side, at the gap and then farther from it, slid along the edge from centred toward each end. Each has a cost (its distance from the centred spot at the gap, plus
 * a charge for the side), so the first clear box in cost order is the nearest clear spot along the target's edge. A box outside the frame, or over `rect`, is not a candidate.
 */
function candidatesOf(rect: Rect, prefer: "above" | "below", size: { w: number; h: number }, frame: Frame, gap: number, s: number): Candidate[] {
  const other = prefer === "above" ? "below" : "above";
  const order: readonly Side[] = [prefer, other, "right", "left"];
  const out: Candidate[] = [];
  const step = STEP * s;
  for (const side of order) {
    const vertical = side === "above" || side === "below";
    const idealX = within(rect.x + rect.w / 2 - size.w / 2, frame.width - size.w);
    const idealY = within(rect.y + rect.h / 2 - size.h / 2, frame.height - size.h);
    const reach = (vertical ? rect.w + size.w : rect.h + size.h) / 2 + step;
    const penalty = (side === prefer ? 0 : side === other ? SIDE_COST.below : SIDE_COST.right) * s;
    for (let away = 0; away <= AWAY_STEPS; away += 1) {
      const main = gap + away * step;
      for (let slide = 0; slide <= reach; slide += step) {
        for (const sign of slide === 0 ? [1] : [1, -1]) {
          const along = slide * sign;
          const box: Rect = vertical
            ? { x: within(rect.x + rect.w / 2 - size.w / 2 + along, frame.width - size.w), y: side === "above" ? rect.y - size.h - main : rect.y + rect.h + main, w: size.w, h: size.h }
            : { x: side === "right" ? rect.x + rect.w + main : rect.x - size.w - main, y: within(rect.y + rect.h / 2 - size.h / 2 + along, frame.height - size.h), w: size.w, h: size.h };
          if (box.x < 0 || box.y < 0 || box.x + box.w > frame.width || box.y + box.h > frame.height || meets(box, rect)) continue;
          const slid = vertical ? Math.abs(box.x - idealX) : Math.abs(box.y - idealY);
          out.push({ box, cost: penalty + away * step * 1.5 + slid });
        }
      }
    }
  }
  return out.sort((a, b) => a.cost - b.cost);
}

/** The box a tap on a chip reaches: the chip, taller to the 44 pt target. */
export const targetOf = (box: Rect): Rect => {
  const pad = Math.max(0, (TAP_H - box.h) / 2);
  return { x: box.x, y: box.y - pad, w: box.w, h: box.h + pad * 2 };
};

export function createPlacer(frame: Frame, s: number, avoid: Avoid): Placer {
  let rings: readonly { raw: Rect; out: Rect }[] = [];
  const taken: Rect[] = [];
  // The lists a chip must keep clear of, strictest first; a chip with no clear side in the first tries the next: it gives up the rings, then the cards, then the words.
  const tiers = (own: Rect): readonly (readonly Rect[])[] => [[...avoid.slots, ...avoid.words, ...avoid.reserved, ...rings.filter((ring) => !same(ring.raw, own)).map((ring) => ring.out), ...taken], [...avoid.slots, ...avoid.words, ...avoid.reserved, ...taken], [...avoid.slots, ...avoid.words, ...taken], [...avoid.words, ...avoid.reserved, ...taken], [...taken]];
  const same = (a: Rect, b: Rect): boolean => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
  const clear = (test: Rect, list: readonly Rect[]): boolean => !list.some((one) => meets(test, one));
  return {
    rings(rects) {
      // A ring is drawn a little outside its rect (3 pt, and its glow).
      rings = rects.map((one) => ({ raw: one, out: { x: one.x - 4 * s, y: one.y - 4 * s, w: one.w + 8 * s, h: one.h + 8 * s } }));
    },
    near({ label, rect, prefer, tappable }) {
      const size = chipSize(label, s);
      const gap = CHIP_GAP * s;
      const boxes = candidatesOf(rect, prefer, size, frame, gap, s).map((one) => one.box);
      // The thing it names is checked on its own, by the box (not by the taller target, which may touch it).
      const kept = tiers(rect).flatMap((list) => boxes.filter((box) => clear(tappable ? targetOf(box) : box, list.filter((one) => !same(one, rect))))).at(0);
      const box = kept ?? fallback(rect, prefer, size, frame, gap);
      taken.push(tappable ? targetOf(box) : box);
      return box;
    },
    edge({ label, top }) {
      const size = chipSize(label, s);
      const x = Math.max(0, frame.width - size.w - 4 * s);
      const steps = Array.from({ length: 8 }, (_, step): Rect => ({ x, y: Math.max(0, Math.min(top, frame.height - size.h) - step * (size.h + CHIP_GAP * s)), w: size.w, h: size.h }));
      const kept = tiers(ORIGIN).flatMap((list) => steps.filter((box) => clear(box, list))).at(0);
      const box = kept ?? (steps[0] as Rect);
      taken.push(box);
      return box;
    },
  };
}

/** No side is clear: the side asked for, kept inside the frame. */
function fallback(rect: Rect, prefer: "above" | "below", size: { w: number; h: number }, frame: Frame, gap: number): Rect {
  const x = Math.min(Math.max(0, rect.x + rect.w / 2 - size.w / 2), Math.max(0, frame.width - size.w));
  const y = prefer === "below" ? Math.min(rect.y + rect.h + gap, Math.max(0, frame.height - size.h)) : Math.max(0, rect.y - size.h - gap);
  return { x, y, w: size.w, h: size.h };
}
