// Pieces of the card (leaf of src/campaign/feats/share): a block of ops with a height, its y measured from its own top. Stacked and then
// shifted into place, so the rules of spacing are written once for both looks.
import { ellipsize, fitName, block } from "./fit.ts";
import { ASCENT, type LookSpec } from "./looks.ts";
import { SHARE_WORDS, eyebrowOf, type ShareFields } from "./fields.ts";
import type { Align, FontRole, Measure, Op } from "./ops.ts";

export type Piece = { height: number; ops: Op[] };

/** A piece's ops moved down by `dy`. */
export function place(piece: Piece, dy: number): Op[] {
  return piece.ops.map((o) => {
    if (o.op === "line") return { ...o, y1: o.y1 + dy, y2: o.y2 + dy };
    return { ...o, y: o.y + dy };
  });
}

/** Pieces one under another with `gap` between them. A piece with no height is skipped. */
export function stack(pieces: Piece[], gap: number | number[]): Piece {
  const ops: Op[] = [];
  let y = 0;
  let first = true;
  pieces.forEach((p, i) => {
    if (p.height === 0 && p.ops.length === 0) return;
    if (!first) y += typeof gap === "number" ? gap : (gap[i - 1] ?? 0);
    first = false;
    ops.push(...place(p, y));
    y += p.height;
  });
  return { height: y, ops };
}

export type Style = { role: FontRole; size: number; spacing: number; lineHeight: number };

/** Lines of text one under another in a box starting at `x`; `x` is the left edge, the centre or the right edge by `align`. `ref` sets the baseline as for a line of that size, so a small label shares a baseline with a larger value. */
export function textPiece(lines: string[], s: Style, color: string, x: number, maxWidth: number, align: Align, ref?: number): Piece {
  const r = ref ?? s.size;
  const ops: Op[] = lines.map((text, i) => ({
    op: "text",
    text,
    role: s.role,
    size: s.size,
    color,
    x,
    y: i * s.lineHeight + (s.lineHeight - r) / 2 + r * ASCENT,
    maxWidth,
    align,
    letterSpacing: s.spacing,
  }));
  return { height: lines.length * s.lineHeight, ops };
}

/** A line of measuring text bound to a role, size and spacing. */
export function widthOf(measure: Measure, s: { role: FontRole; spacing: number }, size: number): (t: string) => number {
  return (t) => measure(t, s.role, size, s.spacing);
}

/** The eyebrow, the name and the condition, each fitted: the eyebrow cut to two lines, the name shrunk, wrapped and cut, the condition cut to four. */
export function headerPiece(f: ShareFields, spec: LookSpec, x: number, maxWidth: number, align: Align, measure: Measure): Piece {
  const e = spec.eyebrow;
  const eyebrow = textPiece(block(eyebrowOf(f), maxWidth, e.maxLines, widthOf(measure, e, e.size)), e, spec.colors.eyebrow, x, maxWidth, align);
  const n = spec.name;
  const fit = fitName(f.name, maxWidth, n, (size) => widthOf(measure, n, size));
  const name = textPiece(fit.lines, { ...n, size: fit.size, lineHeight: Math.round((n.lineHeight * fit.size) / n.size) }, spec.colors.name, x, maxWidth, align);
  const c = spec.condition;
  const condition = textPiece(block(f.condition, maxWidth, c.maxLines, widthOf(measure, c, c.size)), c, spec.colors.condition, x, maxWidth, align);
  return stack([eyebrow, name, condition], [spec.gaps.eyebrowToName, spec.gaps.nameToCondition]);
}

/** The foot: the date at the left and the app's line at the right, on one baseline. */
export function footerPiece(date: string, spec: LookSpec, inner: number, measure: Measure): Piece {
  const f = spec.footer;
  const w = widthOf(measure, f, f.size);
  const dateWidth = Math.floor(inner * 0.4);
  const brandWidth = inner - dateWidth - 24;
  const left = textPiece([ellipsize(date, dateWidth, w)], f, spec.colors.footer, spec.margin, dateWidth, "left");
  const right = textPiece([ellipsize(SHARE_WORDS.brand, brandWidth, w)], f, spec.colors.footer, spec.margin + inner, brandWidth, "right");
  return { height: f.lineHeight, ops: [...left.ops, ...right.ops] };
}
